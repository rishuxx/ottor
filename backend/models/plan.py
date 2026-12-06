from pydantic import BaseModel, Field


class TransportChoice(BaseModel):
    option_name: str = Field(description="Exact name of the chosen option")
    reason: str = Field(description="1-2 simple sentences explaining why, mentioning exact train/route details if present")


class TransitHubPlan(BaseModel):
    routes: list[list[str]] = Field(
        description=(
            "1 to 3 candidate hub city chains (excluding origin and destination) to connect by train + bus, "
            "e.g. [['Chandigarh', 'Kalka'], ['Ambala', 'Kalka']]"
        )
    )


class DayPlan(BaseModel):
    day: int
    title: str = Field(description="Short title, e.g. Beaches of North Goa")
    plan: str = Field(description="2-3 sentences: morning, afternoon, evening")


class Itinerary(BaseModel):
    days: list[DayPlan]


class PlaceList(BaseModel):
    places: list[str] = Field(description="Names of real tourist places")


class DestinationHighlight(BaseModel):
    name: str = Field(description="Real attraction, neighborhood, or local experience name")
    type: str = Field(
        description="Angle/category: Iconic Landmark, Cultural Highlight, Local Experience, Scenic Viewpoint, or Hidden Gem"
    )
    image_query: str = Field(
        description="Specific, descriptive visual query for fetching a real photo, e.g. 'golden hour view of Hawa Mahal Jaipur architecture'"
    )
    why_visit: str = Field(description="Concise 1-2 sentence hook on what makes it special")
    pro_tip: str = Field(
        description="One practical insider tip (best time for photos, crowd avoidance, or nearby local food)"
    )


class DestinationGuide(BaseModel):
    overview: str = Field(
        description="Brief, engaging 2-3 sentence overview of the destination tailored to the traveler"
    )
    highlights: list[DestinationHighlight] = Field(
        description="6 to 8 curated highlights mixing iconic landmarks, local street/cultural highlights, and unique experiences"
    )
    follow_up_questions: list[str] = Field(
        description="1 to 2 quick follow-up questions (travel dates, budget, or specific interests) to tailor the itinerary further"
    )
