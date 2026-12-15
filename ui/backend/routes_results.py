from fastapi import APIRouter, Request
from fastapi.responses import PlainTextResponse
from ui.backend.schemas import (
    ConfusionResponse,
    FinalComparisonResponse,
    FinalComparisonRow,
    SummaryResponse,
)
from ui.backend.results_io import (
    build_summary,
    read_confusion,
    read_final_comparison,
    read_report,
    read_speed,
)

router = APIRouter()

@router.get("/results/summary", response_model=SummaryResponse)
def get_results_summary(request: Request):
    st = request.app.state.molenet
    return SummaryResponse(**build_summary(st))

@router.get("/results/final", response_model=FinalComparisonResponse)
def get_results_final(request: Request):
    st = request.app.state.molenet
    df = read_final_comparison(st.cfg)
    rows = [
        FinalComparisonRow(
            config=str(r["config"]),
            n_taxels=int(r["n_taxels"]),
            contact_pct=int(r["contact_pct"]),
            accuracy=float(r["accuracy"]),
        )
        for _, r in df.iterrows()
    ]
    return FinalComparisonResponse(rows=rows)

@router.get("/results/confusion/{layout}", response_model=ConfusionResponse)
def get_results_confusion(layout: str, request: Request):
    st = request.app.state.molenet
    matrix = read_confusion(st.cfg, layout)
    return ConfusionResponse(classes=list(st.cfg.objects.classes), matrix=matrix)

@router.get("/results/speed")
def get_results_speed(request: Request):
    st = request.app.state.molenet
    return read_speed(st.cfg)

@router.get("/report")
def get_report(request: Request):
    st = request.app.state.molenet
    md = read_report(st.cfg)
    return PlainTextResponse(content=md, media_type="text/markdown; charset=utf-8")
