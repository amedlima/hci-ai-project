import json 
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

api = FastAPI()

api.add_middleware(
    CORSMiddleware,                          # [Allows REACT to interact with fastapi]
    allow_origins=["http://localhost:5173"], # [Allows the localhost:5173 origin]
    allow_methods=["*"],                     # [Allows all methods]
    allow_headers=["*"],                     # [Allows all headers]
)
backend_dir = Path(__file__).resolve().parent.parent
content_dir = backend_dir / "data" / "content"  # Stores the path leading to the (.json) files
submissions_file = backend_dir / "data" / "submissions.json"  # Our JSON "database" of sign-offs and rejections
audit_log_file = backend_dir / "data" / "audit_log.json"      # Every interaction a participant makes, one entry each

# Create the two files as empty lists if they do not exist yet, so the first write never fails
for log_file in (submissions_file, audit_log_file):
    if not log_file.exists():
        log_file.write_text("[]", encoding="utf-8")


existing_sets = ["practice", "set1", "set2", "set3"]

def load_sets(): # Read every set file and return them as: {"set1": {...whole set file ...}}
    loaded = {}  
    for set_id in existing_sets: # This loop opens and reads all .json files.
        with open(content_dir / f"{set_id}.json", "r", encoding="utf-8") as file:
            loaded[set_id] = json.load(file)
    return loaded

loaded_sets = load_sets() # This is run once per server start. [Holds: {"set1": {...whole set file ...}} ]

def condition_a_view(data): # This function will only show information relevant to condition A.
    claim_texts = {}        # Outputs each claim by claim_ID. 
    for claim in data["claims"]:
        claim_texts[claim["claim_id"]] = claim["text"]

    # Seperates each paragraph into a list of clickable sentences.
    paragraphs = []
    for claim_ids in data["summary"]["paragraph_claim_ids"]:
        paragraph = []
        for claim_id in claim_ids:
            paragraph.append({"claim_id": claim_id, "text": claim_texts[claim_id]})
        paragraphs.append(paragraph)

    # This returns full documents without the file field: 
    documents = []
    for doc in data["documents"]:
        documents.append({
            "doc_id": doc["doc_id"],
            "title": doc["title"],
            "meta": doc["meta"],
            "sections": doc["sections"],
        })

    return {
        "set_id": data["set_id"],
        "client": data["client"],
        "condition": "A",
        "task_instruction": data["task_instruction"],
        "summary": {
            "status": data["summary"]["status"],
            "paragraphs": paragraphs,
        },
        "documents": documents,
    }


def condition_b_view(data): # Condition A + the source rows behind every sentence (no confidence: that is Condition C).
    view = condition_a_view(data)
    view["condition"] = "B"

    # claim_id -> its sources, keeping only what the page needs to find and label the rows
    claim_sources = {}
    for claim in data["claims"]:
        sources = []
        for source in claim["sources"]:
            sources.append({
                "doc_id": source["doc_id"],
                "element_id": source["element_id"],   # the row/paragraph id in the document
                "section_ref": source["section_ref"], # e.g. "D1 §1"
                "label": source["label"],             # e.g. "Number of employees"
            })
        claim_sources[claim["claim_id"]] = sources

    # Add the sources to every sentence of the summary
    for paragraph in view["summary"]["paragraphs"]:
        for sentence in paragraph:
            sentence["sources"] = claim_sources[sentence["claim_id"]]

    return view


def condition_c_view(data): # Condition C: the summary as claim cards, each with its sources and the agent's confidence cue.
    claims = []
    for claim in data["claims"]: # claims are already stored in summary order (order 1, 2, 3 ...)
        sources = []
        for source in claim["sources"]:
            sources.append({
                "doc_id": source["doc_id"],
                "element_id": source["element_id"],   # the row/paragraph id in the document
                "section_ref": source["section_ref"], # e.g. "D1 §1"
                "label": source["label"],             # e.g. "Number of employees"
            })
        claims.append({
            "claim_id": claim["claim_id"],
            "order": claim["order"],
            "text": claim["text"],
            "sources": sources,
            "cue": {
                "status": claim["cue"]["status"],         # "Supported", "Uncertain" or "Discrepancy"
                "confidence": claim["cue"]["confidence"], # "High", "Medium" or "Low"
                "note": claim["cue"]["note"],             # the agent's short note
                "check_hint": claim["cue"]["check_hint"], # "Spot-check", "Check" or "Check first"
            },
        })

    # The same documents as A and B
    documents = condition_a_view(data)["documents"]

    # The "Changes since last year" tab: last year's and this year's value of each item, taken from the
    # documents (not from the AI summary). Only Condition C gets it (keeping_conditions_consistent.md).
    # The document is the start of the element ID, e.g. "D3-S1-R1" -> "D3", so the page knows which tab to open.
    changes = []
    for change in data["year_on_year"]:
        changes.append({
            "item": change["item"],
            "previous": change["previous"],
            "current": change["current"],
            "changed": change["changed"],
            "previous_source": {
                "doc_id": change["previous_source"].split("-")[0],
                "element_id": change["previous_source"],
            },
            "current_source": {
                "doc_id": change["current_source"].split("-")[0],
                "element_id": change["current_source"],
            },
        })

    return {
        "set_id": data["set_id"],
        "client": data["client"],
        "condition": "C",
        "task_instruction": data["task_instruction"],
        # The "DRAFT" label, and which claims make up each paragraph, so the "Full summary" view can
        # put the claims back together as the same prose A and B show (the texts are in "claims")
        "summary": {
            "status": data["summary"]["status"],
            "paragraph_claim_ids": data["summary"]["paragraph_claim_ids"],
        },
        "claims": claims,
        "documents": documents,
        "year_on_year": changes,
    }


# API endpoits we use to get data from the documents:
@api.get('/api/sets') # Returns [{"set_id": string, "label": string, "client": string}]                                                                          
def sets():
    echo = []
    for data in loaded_sets.values():
        entry = {"set_id": data["set_id"], "label": data["label"], "client": data["client"]}
        echo.append(entry)
    return echo


@api.get('/api/sets/{set_id}/condition/{condition}') # Returns everything TaskScreen needs for one set in one condition
def condition_view(set_id: str, condition: str):
    if set_id not in loaded_sets:
        raise HTTPException(status_code=404, detail=f"Unknown set: {set_id}")

    data = loaded_sets[set_id]
    if condition == "A":
        return condition_a_view(data)
    if condition == "B":
        return condition_b_view(data)
    if condition == "C":
        return condition_c_view(data)

    raise HTTPException(status_code=404, detail=f"Unknown condition: {condition}")


# Writing to our JSON files (submissions.json and audit_log.json):
file_lock = threading.Lock() # Stops two requests from writing a file at the same moment


def append_to_json_list(path, id_field, fields): # Adds one entry to the list in a JSON file and returns it
    with file_lock:
        with open(path, "r", encoding="utf-8") as file:
            entries = json.load(file)

        # Next ID = last ID + 1, or 1 if the file is still empty
        next_id = entries[-1][id_field] + 1 if entries else 1

        entry = {id_field: next_id, **fields}
        entries.append(entry)

        with open(path, "w", encoding="utf-8") as file:
            json.dump(entries, file, indent=2)

    return entry


def now_utc(): # The server's clock, e.g. "2026-11-27T14:03:12.481+00:00"
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


# Participant IDs look like P01, P02 ... (P00 for testing). The pattern stops anyone typing a name (SR-04).
ParticipantId = Field(pattern=r"^P\d{2}$")


# Saving sign-offs and rejections:
class ClaimJudgement(BaseModel): # What the participant decided about one sentence of the summary
    claim_id: str
    judgement: Literal["correct", "incorrect"] | None  # None = the participant did not mark this sentence
    corrected_text: str | None = None                   # Only for "incorrect": the sentence as the participant rewrote it


class Submission(BaseModel): # The shape of the JSON body React sends. FastAPI rejects anything else with a 422.
    participant_id: str = ParticipantId
    set_id: str
    condition: str
    status: Literal["sign_off", "reject"]  # Only these two values are allowed
    message: str | None = None             # The rejection reason, None for a sign-off
    claims: list[ClaimJudgement]           # One entry per sentence of the summary


@api.post('/api/submissions') # Appends one submission to submissions.json and returns the saved entry
def create_submission(submission: Submission):
    if submission.set_id not in loaded_sets:
        raise HTTPException(status_code=404, detail=f"Unknown set: {submission.set_id}")

    message = (submission.message or "").strip()
    if submission.status == "reject" and message == "":
        raise HTTPException(status_code=422, detail="A rejection needs a reason")

    # Every sentence of this set must be sent exactly once, and nothing else, so the file can be scored later
    expected_ids = {claim["claim_id"] for claim in loaded_sets[submission.set_id]["claims"]}
    sent_ids = [claim.claim_id for claim in submission.claims]
    if sorted(sent_ids) != sorted(expected_ids):
        raise HTTPException(status_code=422, detail="The sentence judgements do not match this set")

    claims = []
    for claim in submission.claims:
        corrected = (claim.corrected_text or "").strip()
        claims.append({
            "claim_id": claim.claim_id,
            "judgement": claim.judgement,
            # Keep the correction only for an incorrect sentence that was actually rewritten
            "corrected_text": corrected if claim.judgement == "incorrect" and corrected else None,
        })

    return append_to_json_list(submissions_file, "submission_id", {
        "participant_id": submission.participant_id,
        "set_id": submission.set_id,
        "condition": submission.condition,
        "status": submission.status,
        "message": message if submission.status == "reject" else None,
        "claims": claims,
        "submitted_at": now_utc(),
    })


# Logging every interaction (audit_log.json):
class AuditEvent(BaseModel):
    participant_id: str = ParticipantId
    set_id: str | None = None     # None for events outside a task, e.g. "session_started"
    condition: str | None = None
    event: str = Field(min_length=1, max_length=64)  # e.g. "sentence_selected", "marked_incorrect"
    details: dict = {}            # Extra facts about the event, e.g. {"claim_id": "S1-C02"}
    client_time: str              # When it happened in the browser (ISO time), so the order is exact


@api.post('/api/audit') # Appends one event to audit_log.json and returns the saved entry
def create_audit_event(event: AuditEvent):
    return append_to_json_list(audit_log_file, "event_id", {
        "participant_id": event.participant_id,
        "set_id": event.set_id,
        "condition": event.condition,
        "event": event.event,
        "details": event.details,
        "client_time": event.client_time,
        "logged_at": now_utc(),   # When the server received it
    })


@api.get('/api/audit/{participant_id}/{set_id}/{condition}') # Returns the logged events of one task, oldest first
def read_audit_events(participant_id: str, set_id: str, condition: str):
    with file_lock:
        with open(audit_log_file, "r", encoding="utf-8") as file:
            entries = json.load(file)

    events = [
        entry for entry in entries
        if entry["participant_id"] == participant_id
        and entry["set_id"] == set_id
        and entry["condition"] == condition
    ]

    # Only the latest attempt: start from the last time this task was opened
    # (switching condition or set and coming back opens the task again and starts it fresh)
    starts = [index for index, entry in enumerate(events) if entry["event"] == "task_opened"]
    if starts:
        events = events[starts[-1]:]
    return events
