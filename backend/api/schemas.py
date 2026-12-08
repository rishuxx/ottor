from typing import Optional

from pydantic import BaseModel

from backend.models.trip_query import Mode


class ParseRequest(BaseModel):
    mode: Mode
    query: str


class PlanRequest(BaseModel):
    mode: Mode
    query: str


class ReplanRequest(BaseModel):
    thread_id: str
    selected_transport: str


class PackingItemSchema(BaseModel):
    id: str
    name: str
    quantity: int = 1
    packed: bool = False


class PackingCategorySchema(BaseModel):
    id: str
    name: str
    icon: str = "package"
    items: list[PackingItemSchema] = []


class PackingSaveRequest(BaseModel):
    trip_key: str
    trip_label: str = ""
    lists: list[PackingCategorySchema] = []


class UserMemoryUpdateRequest(BaseModel):
    home_city: str = ""
    travel_style: str = ""
    typical_budget_inr: Optional[int] = None
    default_travelers: Optional[int] = None
    favorite_interests: list[str] = []
    notes: str = ""
    auto_apply: bool = True


class SaveTripRequest(BaseModel):
    thread_id: str
    query: str = ""
    mode: str = "full_trip"
    title: str = ""
    plan: dict
