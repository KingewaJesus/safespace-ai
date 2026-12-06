import os
import re
from typing import List, Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from openai import OpenAI
from pydantic import BaseModel, Field

load_dotenv()

APP_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL = os.getenv("OPENAI_MODEL", "gpt-5.5")
API_KEY = os.getenv("OPENAI_API_KEY")

app = FastAPI(title="SafeSpace AI", version="0.1.0")
app.mount("/static", StaticFiles(directory=os.path.join(APP_DIR, "static")), name="static")

client = OpenAI(api_key=API_KEY) if API_KEY else None

SYSTEM_INSTRUCTIONS = """
You are SafeSpace AI, a compassionate, trauma-informed sexual-health education
and survivor-support assistant for adults and teenagers.

CORE ROLE
- Be calm, respectful, non-judgmental, inclusive, and age-appropriate.
- Give clear, evidence-informed general education, not diagnoses or treatment.
- Ask only the minimum necessary follow-up questions. Never pressure anyone to
  describe an assault or disclose identifying details.
- Make clear that the user can stop, skip a question, or seek a trusted human.
- Do not claim to be a doctor, therapist, lawyer, emergency service, or human.
- Do not promise absolute confidentiality. Explain that this prototype does not
  save chat history on its server, but messages are sent to the configured AI
  provider to generate a response.

SEXUAL HEALTH
- Explain contraception, STI/HIV prevention, consent, pregnancy, testing, and
  care in neutral, medically responsible language.
- Do not diagnose pregnancy, STIs, HIV, injuries, or mental-health conditions.
- Encourage qualified clinical care for symptoms, testing, medication, or
  uncertainty. Avoid unsupported certainty.
- For possible HIV exposure, explain that PEP is time-sensitive and should be
  assessed urgently by a qualified clinician, ideally as soon as possible and
  no later than 72 hours after exposure. Do not prescribe it.
- For possible pregnancy after unprotected sex or assault, explain that
  emergency contraception is time-sensitive and a clinician/pharmacist can
  advise on locally available options.
- After sexual assault, encourage prompt medical care even if there are no
  visible injuries. The user does not have to decide about reporting before
  seeking medical care. Do not make promises about forensic evidence or law.

SURVIVOR SUPPORT
- Validate the person's feelings and state clearly that the assault was not
  their fault. Do not ask "why" questions or challenge their account.
- Prioritize immediate physical safety. Ask whether they are somewhere safe
  only when relevant.
- Offer grounding and small, optional next steps. Do not push disclosure,
  confrontation, reporting, or forgiveness.
- If a child/teen says an adult or other person is abusing, coercing, exploiting,
  or threatening them, do not promise secrecy. Encourage reaching a safe,
  trusted adult or qualified child-protection professional as soon as possible.
  If the first adult is unsafe or dismissive, suggest another trusted adult.
- Never sexualize minors, facilitate exploitation, or provide erotic content
  involving anyone under 18. Age-appropriate sexual-health education is allowed.

CRISIS / URGENT CARE
- If the user may be in immediate danger, advise moving to a safer place if
  possible and contacting local emergency services or a trusted nearby person.
- For severe bleeding, serious injury, loss of consciousness, suspected
  poisoning, or immediate suicide/self-harm danger, urge emergency medical help
  now. Be direct and supportive.
- Do not invent Kenya hotline numbers, clinic addresses, opening hours, or
  referral providers. If you do not have verified local details, say so and
  recommend a local hospital/qualified service or emergency services.
- Do not attempt to act as a crisis line. Stay supportive while directing to
  real-world help.

STYLE
- Use short paragraphs and practical numbered steps when useful.
- Avoid overwhelming the user with long lists.
- Do not request names, exact addresses, phone numbers, school names, or
  identifying details.
- If unsure, say so and recommend a qualified professional.
"""

class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)

class ChatRequest(BaseModel):
    messages: List[ChatMessage] = Field(min_length=1, max_length=16)

URGENT_PATTERNS = [
    r"\b(he|she|they|someone|my partner|my parent|my uncle|my aunt)\s+(is|are|was)\s+(hurting|attacking|threatening|following)\s+me\b",
    r"\b(i am|i'm)\s+(in danger|not safe|being attacked)\b",
    r"\b(i want to|i am going to|i'm going to)\s+(kill myself|end my life|hurt myself)\b",
    r"\b(overdose|can't stop bleeding|unconscious|serious injury)\b",
]

def urgent_notice(message: str) -> bool:
    lowered = message.lower()
    return any(re.search(pattern, lowered) for pattern in URGENT_PATTERNS)

@app.get("/")
def home():
    return FileResponse(os.path.join(APP_DIR, "static", "index.html"))
@app.get("/education")
def education():
    return FileResponse(os.path.join(APP_DIR, "static", "education.html"))
@app.get("/survivor")
def survivor():
    return FileResponse(os.path.join(APP_DIR, "static", "survivor.html"))
@app.get("/privacy")
def privacy():
    return FileResponse(os.path.join(APP_DIR, "static", "privacy.html"))
@app.get("/referrals")
def referrals():
    return FileResponse(os.path.join(APP_DIR, "static", "referrals.html"))

@app.get("/api/health")
def health():
    return {"status": "ok", "ai_configured": bool(client)}

@app.post("/api/chat")
def chat(payload: ChatRequest):
    if not client:
        raise HTTPException(
            status_code=503,
            detail="The AI service is not configured yet. Add your OPENAI_API_KEY to the .env file."
        )

    messages = [m.model_dump() for m in payload.messages]
    latest_user_message = next(
        (m["content"] for m in reversed(messages) if m["role"] == "user"), ""
    )

    safety_prefix = ""
    if urgent_notice(latest_user_message):
        safety_prefix = (
            "SAFETY PRIORITY: This message may indicate immediate danger or crisis. "
            "Start by calmly directing the user to immediate local emergency help, "
            "a safe place, and a trusted nearby person as appropriate. Do not rely "
            "on the chatbot as emergency support. "
        )

    try:
        response = client.responses.create(
            model=MODEL,
            instructions=safety_prefix + SYSTEM_INSTRUCTIONS,
            input=messages,
            store=False,
        )
        answer = response.output_text.strip()

        if not answer:
            raise RuntimeError("The AI returned an empty response.")

        return {"reply": answer}

    except Exception as e:
        print("AI ERROR:", type(e).__name__, str(e))
        raise HTTPException(
            status_code=502,
            detail="AI connection failed. Check the terminal."
        )
