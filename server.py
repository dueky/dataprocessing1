"""성과 관리 대시보드 로컬 서버."""

from pathlib import Path

import pandas as pd
from flask import Flask, jsonify, send_from_directory

ROOT = Path(__file__).resolve().parent
DATA_FILE = ROOT / "성과급데이터.xlsx"

app = Flask(__name__)


def load_data() -> pd.DataFrame:
    return pd.read_excel(DATA_FILE)


def build_summary(df: pd.DataFrame) -> dict:
    grade_order = ["S", "A", "B", "C"]
    grade_counts = (
        df["성과 평가 등급"]
        .value_counts()
        .reindex(grade_order, fill_value=0)
        .astype(int)
        .to_dict()
    )

    dept_stats = (
        df.groupby("부서")
        .agg(
            인원=("사원번호", "count"),
            KPI=("KPI 달성도(%)", "mean"),
            프로젝트=("프로젝트 완수율(%)", "mean"),
            MBO=("MBO 목표 달성도(%)", "mean"),
            역량=("역량 평가 점수", "mean"),
            연봉=("연봉(원)", "mean"),
        )
        .round(2)
        .reset_index()
        .to_dict(orient="records")
    )

    title_stats = (
        df.groupby("직함")
        .agg(
            인원=("사원번호", "count"),
            KPI=("KPI 달성도(%)", "mean"),
            역량=("역량 평가 점수", "mean"),
            연봉=("연봉(원)", "mean"),
        )
        .round(2)
        .reset_index()
        .to_dict(orient="records")
    )

    grade_stats = (
        df.groupby("성과 평가 등급")
        .agg(
            인원=("사원번호", "count"),
            KPI=("KPI 달성도(%)", "mean"),
            프로젝트=("프로젝트 완수율(%)", "mean"),
            MBO=("MBO 목표 달성도(%)", "mean"),
            역량=("역량 평가 점수", "mean"),
            연봉=("연봉(원)", "mean"),
        )
        .round(2)
        .reindex(grade_order)
        .reset_index()
        .to_dict(orient="records")
    )

    return {
        "total": len(df),
        "avg_kpi": round(df["KPI 달성도(%)"].mean(), 2),
        "avg_project": round(df["프로젝트 완수율(%)"].mean(), 2),
        "avg_mbo": round(df["MBO 목표 달성도(%)"].mean(), 2),
        "avg_competency": round(df["역량 평가 점수"].mean(), 2),
        "avg_salary": round(df["연봉(원)"].mean()),
        "grade_counts": grade_counts,
        "dept_stats": dept_stats,
        "title_stats": title_stats,
        "grade_stats": grade_stats,
        "departments": sorted(df["부서"].unique().tolist()),
        "titles": sorted(df["직함"].unique().tolist()),
        "grades": grade_order,
    }


@app.get("/")
def index() -> object:
    return send_from_directory(ROOT, "index.html")


@app.get("/<path:filename>")
def static_files(filename: str) -> object:
    allowed = {"styles.css", "app.js"}
    if filename not in allowed:
        return jsonify({"error": "not found"}), 404
    return send_from_directory(ROOT, filename)


@app.get("/api/data")
def api_data() -> object:
    df = load_data()
    records = df.to_dict(orient="records")
    return jsonify({"employees": records, "summary": build_summary(df)})


@app.get("/api/health")
def health() -> object:
    return jsonify({"ok": True, "data_file": DATA_FILE.name, "exists": DATA_FILE.exists()})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5051, debug=True)
