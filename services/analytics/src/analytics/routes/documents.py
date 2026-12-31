from fastapi import APIRouter, Depends

from analytics.deps import get_ingestion_service
from analytics.retrieval.ingest import IngestionService
from analytics.retrieval.models import DocumentIn
from analytics.schemas.documents import DocumentRequest, DocumentResponse

router = APIRouter()


@router.post(
    "/documents",
    status_code=201,
    response_model=DocumentResponse,
    response_model_by_alias=True,
)
def post_document(
    body: DocumentRequest,
    service: IngestionService = Depends(get_ingestion_service),
) -> DocumentResponse:
    # Tenant comes from the request body only, never from the text.
    result = service.ingest(
        body.tenant_id, DocumentIn(source_ref=body.source_ref, title=body.title), body.text
    )
    return DocumentResponse(document_id=result.document_id, chunk_count=result.chunk_count)
