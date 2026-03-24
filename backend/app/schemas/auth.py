from uuid import UUID
from pydantic import BaseModel, EmailStr, Field


class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=200)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class TokenRefresh(BaseModel):
    refresh_token: str


class GoogleAuth(BaseModel):
    id_token: str = Field(min_length=10, max_length=5000)


class AppleAuth(BaseModel):
    """Sign in with Apple — the iOS app sends the identity token (JWT) from ASAuthorization."""
    id_token: str = Field(min_length=10, max_length=5000)
    full_name: str | None = Field(default=None, max_length=200)


class UserOut(BaseModel):
    id: UUID
    email: str
    full_name: str
    is_active: bool
    is_admin: bool = False

    model_config = {"from_attributes": True}
