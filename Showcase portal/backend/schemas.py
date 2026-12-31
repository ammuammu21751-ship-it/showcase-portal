from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional
import re

# ── Register ──────────────────────────────────────
class UserRegister(BaseModel):
    email:    EmailStr
    password: str
    mobile:   Optional[str] = None
    role:     Optional[str] = "student"

    @field_validator("password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters.")
        if not re.search(r"[A-Za-z]", v):
            raise ValueError("Password must contain at least one letter.")
        if not re.search(r"[0-9]", v):
            raise ValueError("Password must contain at least one number.")
        return v

    @field_validator("mobile")
    @classmethod
    def mobile_format(cls, v):
        if v and not re.match(r"^[6-9]\d{9}$", v):
            raise ValueError("Enter a valid 10-digit Indian mobile number.")
        return v

    @field_validator("role")
    @classmethod
    def valid_role(cls, v):
        allowed = {"student", "faculty", "enterprise", "parent"}
        if v not in allowed:
            raise ValueError(f"Role must be one of {allowed}.")
        return v

# ── Login ──────────────────────────────────────────
class UserLogin(BaseModel):
    email:    EmailStr
    password: str

# ── Responses ─────────────────────────────────────
class UserResponse(BaseModel):
    id:       int
    email:    str
    mobile:   Optional[str]
    role:     str

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type:   str = "bearer"
    user:         UserResponse
