import json
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session as DBSession
from groq import Groq

from app.db import get_db
from app.models import Session, Message
from app.schemas import ChatRequest, MessageOut, SessionOut
from app.config import settings

router = APIRouter()
groq_client = Groq(api_key=settings.groq_api_key)


@router.post("/sessions", response_model=SessionOut)
def create_session(db: DBSession = Depends(get_db)):
    session = Session()
    db.add(session)
    db.commit()
    db.refresh(session)
    return {"id": session.id}


@router.get("/sessions", response_model=list[SessionOut])
def list_sessions(db: DBSession = Depends(get_db)):
    sessions = db.query(Session).order_by(Session.created_at.desc()).all()
    return [{"id": s.id} for s in sessions]


@router.get("/sessions/{session_id}/messages", response_model=list[MessageOut])
def get_messages(session_id: str, db: DBSession = Depends(get_db)):
    return (
        db.query(Message)
        .filter(Message.session_id == session_id)
        .order_by(Message.created_at)
        .all()
    )


@router.post("/chat/stream")
def chat_stream(req: ChatRequest, db: DBSession = Depends(get_db)):
    user_msg = Message(session_id=req.session_id, role="user", content=req.message)
    db.add(user_msg)
    db.commit()

    history = (
        db.query(Message)
        .filter(Message.session_id == req.session_id)
        .order_by(Message.created_at)
        .all()
    )
    groq_messages = [{"role": m.role, "content": m.content} for m in history]

    def generate():
        full_reply = ""
        stream = groq_client.chat.completions.create(
            model=settings.groq_model,
            messages=groq_messages,
            stream=True,
        )
        for chunk in stream:
            token = chunk.choices[0].delta.content or ""
            full_reply += token
            yield token

        db_gen = get_db()
        db_session = next(db_gen)
        assistant_msg = Message(
            session_id=req.session_id, role="assistant", content=full_reply
        )
        db_session.add(assistant_msg)
        db_session.commit()

    return StreamingResponse(generate(), media_type="text/plain")