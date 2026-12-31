from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel

_request_config = ConfigDict(alias_generator=to_camel)
_response_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class DocumentRequest(BaseModel):
    model_config = _request_config

    tenant_id: str = Field(min_length=1, max_length=256)
    source_ref: str = Field(min_length=1, max_length=256)
    title: str = Field(max_length=512)
    kind: Literal["brand_guideline", "campaign_note"]
    text: str = Field(max_length=1_000_000)

    @field_validator("tenant_id", "source_ref")
    @classmethod
    def _id_not_blank(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("must contain non-whitespace characters")
        return v

    @field_validator("text")
    @classmethod
    def _text_not_blank(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("text must contain non-whitespace characters")
        return v


class DocumentResponse(BaseModel):
    model_config = _response_config

    document_id: str
    chunk_count: int
