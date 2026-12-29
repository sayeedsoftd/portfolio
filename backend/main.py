"""
Abu Sayeed Portfolio Backend API
Built with FastAPI & Python
Provides contact handling, status monitoring, and profile data services.
"""

from fastapi import FastAPI, HTTPException, UploadFile, File, Form, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone
import json
import os
import uuid
import re
import shutil

app = FastAPI(
    title="Abu Sayeed Portfolio API",
    description="Backend API for Abu Sayeed - AI Automation Expert & Web Developer",
    version="1.0.0"
)

# Enable CORS for Vite frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

CONTACTS_FILE = os.path.join(os.path.dirname(__file__), "contacts_inbox.json")
ANALYTICS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "analytics"))
ANALYTICS_MANIFEST = os.path.join(ANALYTICS_DIR, "manifest.json")
ALLOWED_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB per screenshot
EMAIL_REGEX = r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$'

os.makedirs(ANALYTICS_DIR, exist_ok=True)


def _read_analytics_manifest() -> list:
    if not os.path.exists(ANALYTICS_MANIFEST):
        return []
    try:
        with open(ANALYTICS_MANIFEST, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, list) else []
    except Exception:
        return []


def _write_analytics_manifest(items: list) -> None:
    tmp_path = ANALYTICS_MANIFEST + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(items, f, indent=2, ensure_ascii=False)
    os.replace(tmp_path, ANALYTICS_MANIFEST)


class ContactRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100, description="Sender's full name")
    email: str = Field(..., min_length=5, max_length=150, description="Valid email address")
    subject: str = Field(..., min_length=3, max_length=150, description="Message subject or project type")
    message: str = Field(..., min_length=10, max_length=5000, description="Detailed message or project brief")


class ContactResponse(BaseModel):
    success: bool
    message: str
    ticket_id: str
    timestamp: str


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "developer": "Abu Sayeed",
        "role": "AI Automation Expert & Web Developer",
        "server_time": datetime.utcnow().isoformat() + "Z",
        "uptime": "99.99%",
        "version": "1.0.0"
    }


@app.get("/api/profile")
def get_profile_summary():
    return {
        "name": "Abu Sayeed",
        "tagline": "I turn boring work into smart automation",
        "location": "Comilla, Bangladesh",
        "availability": "Open for high-impact AI Automation & Full-Stack Web Projects",
        "email": "abusayeedt202@gmail.com",
        "phone": "+880 1762-525468"
    }


@app.post("/api/contact", response_model=ContactResponse)
async def submit_contact(payload: ContactRequest):
    if not re.match(EMAIL_REGEX, payload.email):
        raise HTTPException(status_code=400, detail="Invalid email address format.")

    ticket_id = f"TICK-{uuid.uuid4().hex[:8].upper()}"
    timestamp = datetime.utcnow().isoformat() + "Z"
    
    entry = {
        "ticket_id": ticket_id,
        "name": payload.name,
        "email": payload.email,
        "subject": payload.subject,
        "message": payload.message,
        "timestamp": timestamp,
        "status": "new"
    }

    # Save to local records storage
    try:
        data = []
        if os.path.exists(CONTACTS_FILE):
            with open(CONTACTS_FILE, "r", encoding="utf-8") as f:
                try:
                    data = json.load(f)
                except Exception:
                    data = []
        data.append(entry)
        with open(CONTACTS_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)
    except Exception as e:
        print(f"Notice: Failed to persist contact locally: {e}")

    return ContactResponse(
        success=True,
        message=f"Thank you, {payload.name}! Your message has been received. Abu Sayeed will get back to you within 24 hours.",
        ticket_id=ticket_id,
        timestamp=timestamp
    )


@app.get("/api/analytics/screenshots")
def list_analytics_screenshots():
    """Return all uploaded AI & Analytics screenshots stored in public/analytics/manifest.json."""
    return {"items": _read_analytics_manifest()}


@app.post("/api/analytics/upload")
async def upload_analytics_screenshots(
    files: List[UploadFile] = File(...),
    title: Optional[str] = Form(None),
    caption: Optional[str] = Form(None),
    tag: Optional[str] = Form("Analytics"),
):
    """Save uploaded analytics project screenshots into public/analytics/ and update manifest.json."""
    if not files:
        raise HTTPException(status_code=400, detail="No files provided.")

    items = _read_analytics_manifest()
    created_items = []

    for upload in files:
        original_name = upload.filename or "screenshot.png"
        base_name, ext = os.path.splitext(original_name)
        ext = ext.lower()
        if ext not in ALLOWED_IMAGE_EXTS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file format '{ext}'. Allowed: PNG, JPG, JPEG, WEBP, GIF.",
            )

        content = await upload.read()
        if len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=400, detail=f"File '{original_name}' exceeds 10 MB limit.")

        safe_slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", base_name).strip("-").lower() or "analytics"
        item_id = f"ana-{uuid.uuid4().hex[:8]}"
        saved_filename = f"{safe_slug}-{item_id}{ext}"
        dest_path = os.path.join(ANALYTICS_DIR, saved_filename)

        with open(dest_path, "wb") as out_f:
            out_f.write(content)

        pretty_title = (title or "").strip() or base_name.replace("-", " ").replace("_", " ").strip().title() or "Analytics Dashboard"
        entry = {
            "id": item_id,
            "title": pretty_title,
            "caption": (caption or "").strip() or "AI & Data Analytics project screenshot",
            "tag": (tag or "Analytics").strip() or "Analytics",
            "imageUrl": f"/analytics/{saved_filename}",
            "filename": saved_filename,
            "createdAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        }
        items.insert(0, entry)
        created_items.append(entry)

    _write_analytics_manifest(items)
    return {
        "success": True,
        "uploaded": created_items,
        "total": len(items),
    }


@app.delete("/api/analytics/{item_id}")
def delete_analytics_screenshot(item_id: str):
    """Remove an uploaded analytics screenshot from manifest.json and disk."""
    items = _read_analytics_manifest()
    target = next((it for it in items if it.get("id") == item_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Screenshot not found.")

    filename = target.get("filename")
    if filename:
        file_path = os.path.join(ANALYTICS_DIR, os.path.basename(filename))
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
            except Exception:
                pass

    updated = [it for it in items if it.get("id") != item_id]
    _write_analytics_manifest(updated)
    return {"success": True, "deleted_id": item_id, "total": len(updated)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
