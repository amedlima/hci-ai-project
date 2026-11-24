import json 
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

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

    # Conditions B and C get their own view functions later
    raise HTTPException(status_code=404, detail=f"Condition {condition} is not available yet")


# Saving sign-offs and rejections:
class Submission(BaseModel): # The shape of the JSON body React sends. FastAPI rejects anything else with a 422.
    set_id: str
    condition: str
    status: Literal["sign_off", "reject"]  # Only these two values are allowed
    message: str | None = None             # The rejection reason, None for a sign-off

submissions_lock = threading.Lock() # Stops two requests from writing the file at the same moment


@api.post('/api/submissions') # Appends one submission to submissions.json and returns the saved entry
def create_submission(submission: Submission):
    if submission.set_id not in loaded_sets:
        raise HTTPException(status_code=404, detail=f"Unknown set: {submission.set_id}")

    message = (submission.message or "").strip()
    if submission.status == "reject" and message == "":
        raise HTTPException(status_code=422, detail="A rejection needs a reason")

    with submissions_lock:
        with open(submissions_file, "r", encoding="utf-8") as file:
            submissions = json.load(file)

        # Next ID = last ID + 1, or 1 if the file is still empty
        next_id = submissions[-1]["submission_id"] + 1 if submissions else 1

        entry = {
            "submission_id": next_id,
            "set_id": submission.set_id,
            "condition": submission.condition,
            "status": submission.status,
            "message": message if submission.status == "reject" else None,
            "submitted_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }
        submissions.append(entry)

        with open(submissions_file, "w", encoding="utf-8") as file:
            json.dump(submissions, file, indent=2)

    return entry
