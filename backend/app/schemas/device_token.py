from uuid import UUID
from pydantic import BaseModel, Field


class DeviceTokenRegister(BaseModel):
    token: str = Field(min_length=1, max_length=500)
    platform: str = Field(pattern="^(ios|android|web)$")


class DeviceTokenOut(BaseModel):
    id: UUID
    platform: str
    is_active: bool

    model_config = {"from_attributes": True}
