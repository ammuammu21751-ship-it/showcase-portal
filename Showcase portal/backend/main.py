from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from database import engine, get_db, Base
from models import User
from schemas import UserRegister, UserLogin, UserResponse, TokenResponse
from auth import hash_password, verify_password, create_access_token

# Create all tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Showcase Portal API",
    description="CSE Department – Arunachala College of Engineering for Women",
    version="1.0.0",
)

# Allow frontend (Live Server) to call the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500", "http://localhost:5500", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Health check ──────────────────────────────────
@app.get("/", tags=["Health"])
def root():
    return {"status": "ok", "message": "Showcase Portal API is running."}

# ── Register ──────────────────────────────────────
@app.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED, tags=["Auth"])
def register(payload: UserRegister, db: Session = Depends(get_db)):

    # Check duplicate email
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=400, detail="Email is already registered.")

    # Check duplicate mobile
    if payload.mobile and db.query(User).filter(User.mobile == payload.mobile).first():
        raise HTTPException(status_code=400, detail="Mobile number is already registered.")

    user = User(
        email    = payload.email,
        mobile   = payload.mobile,
        password = hash_password(payload.password),
        role     = payload.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

# ── Login ─────────────────────────────────────────
@app.post("/login", response_model=TokenResponse, tags=["Auth"])
def login(payload: UserLogin, db: Session = Depends(get_db)):

    user = db.query(User).filter(User.email == payload.email).first()

    if not user or not verify_password(payload.password, user.password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled.")

    token = create_access_token({"sub": str(user.id), "role": user.role})

    return TokenResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )
