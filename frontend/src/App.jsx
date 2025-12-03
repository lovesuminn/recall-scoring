// frontend/src/App.jsx
import React, { useState } from "react";
import { Plus, Trash2, CheckCircle, Download } from "lucide-react";
import "./App.css";

const RecallScoringSystem = () => {
  const [sourceText, setSourceText] = useState("");
  const [keywordsList, setKeywordsList] = useState([]);
  const [categories, setCategories] = useState([
    { id: 1, name: "카테고리 1", keywords: "" },
    { id: 2, name: "카테고리 2", keywords: "" },
    { id: 3, name: "카테고리 3", keywords: "" },
    { id: 4, name: "카테고리 4", keywords: "" },
    { id: 5, name: "카테고리 5", keywords: "" },
    { id: 6, name: "카테고리 6", keywords: "" },
    { id: 7, name: "카테고리 7", keywords: "" },
  ]);
  const [responses, setResponses] = useState([
    { id: 1, name: "Response 1", text: "", scores: {} },
  ]);
  const [activeTab, setActiveTab] = useState("setup");

  // 1) 원문에서 키워드 자동 추출(아주 단순 버전)
  const extractKeywords = async () => {
  if (!sourceText.trim()) return;

  try {
    const res = await fetch("/api/extract_keywords", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: sourceText }),
    });

    const data = await res.json();
    // 백엔드에서 명사만 골라서 보내줌
    setKeywordsList(data.keywords || []);
  } catch (err) {
    console.error(err);
    alert("키워드 추출 서버와 연결할 수 없습니다.");
  }
};


  // 2) 키워드 매칭 수 세기
  const countMatches = (responseText, keywords) => {
    const keywordArray = Array.isArray(keywords)
      ? keywords
      : keywords.split(",").map((k) => k.trim());

    const text = responseText || "";
    return keywordArray.filter(
      (keyword) => keyword && text.includes(keyword)
    ).length;
  };

  // 3) 1-1 점수 계산 (양적 회상)
  const calculateScore_1_1 = (matchCount) => {
    if (matchCount >= 25) return 15;
    if (matchCount >= 20) return 13;
    if (matchCount >= 15) return 11;
    if (matchCount >= 10) return 8;
    if (matchCount >= 7) return 5;
    if (matchCount >= 4) return 3;
    if (matchCount >= 1) return 1;
    return 0;
  };

  // 4) 응답 한 개 자동 채점
  const scoreResponse = (response) => {
    const scores = {};

    // 1-1: 핵심 단어 재현율 (15점)
    const matchedCount = countMatches(response.text, keywordsList);
    scores.score_1_1 = calculateScore_1_1(matchedCount);
    scores.matchedCount = matchedCount;

    // 2-1: 필수 핵심 개념 (7점)
    scores.score_2_1 = 0;
    scores.categoryDetails = [];

    categories.forEach((cat) => {
      const catKeywords = cat.keywords
        .split(",")
        .map((k) => k.trim())
        .filter((k) => k);

      const matched = countMatches(response.text, catKeywords) > 0;
      if (matched) {
        scores.score_2_1 += 1;
      }
      scores.categoryDetails.push({ name: cat.name, matched });
    });

    // 2-2 ~ 3-2: 수동 입력용 (처음엔 0)
    scores.score_2_2 = response.scores?.score_2_2 || 0;
    scores.score_3_1_step1 = response.scores?.score_3_1_step1 || 0;
    scores.score_3_1_step2 = response.scores?.score_3_1_step2 || 0;
    scores.score_3_1_step3 = response.scores?.score_3_1_step3 || 0;
    scores.score_3_2_bio = response.scores?.score_3_2_bio || 0;
    scores.score_3_2_env = response.scores?.score_3_2_env || 0;
    scores.score_3_2_social = response.scores?.score_3_2_social || 0;

    scores.total =
      scores.score_1_1 +
      scores.score_2_1 +
      scores.score_2_2 +
      scores.score_3_1_step1 +
      scores.score_3_1_step2 +
      scores.score_3_1_step3 +
      scores.score_3_2_bio +
      scores.score_3_2_env +
      scores.score_3_2_social;

    return scores;
  };

  // 5) 응답 추가
  const addResponse = () => {
    const newId =
      responses.length > 0
        ? Math.max(...responses.map((r) => r.id)) + 1
        : 1;
    setResponses([
      ...responses,
      { id: newId, name: `Response ${newId}`, text: "", scores: {} },
    ]);
  };

  // 6) 응답 삭제
  const deleteResponse = (id) => {
    setResponses(responses.filter((r) => r.id !== id));
  };

  // 7) 카테고리 추가
  const addCategory = () => {
    const newId =
      categories.length > 0
        ? Math.max(...categories.map((c) => c.id)) + 1
        : 1;
    setCategories([
      ...categories,
      { id: newId, name: `카테고리 ${newId}`, keywords: "" },
    ]);
  };

  // 8) 수동 점수 업데이트
  const updateManualScore = (responseId, scoreField, value) => {
    setResponses(
      responses.map((r) => {
        if (r.id === responseId) {
          const newScores = { ...r.scores, [scoreField]: parseInt(value) || 0 };
          const autoScored = scoreResponse({ ...r, scores: newScores });
          return { ...r, scores: autoScored };
        }
        return r;
      })
    );
  };

  // 9) 모든 응답 자동 채점
  const scoreAllResponses = () => {
    setResponses(responses.map((r) => ({ ...r, scores: scoreResponse(r) })));
    setActiveTab("results");
  };

  // 10) CSV 내보내기
  const exportToCSV = () => {
    const headers = [
      "ID",
      "Name",
      "1-1(15)",
      "2-1(7)",
      "2-2(3)",
      "3-1-1(3)",
      "3-1-2(3)",
      "3-1-3(3)",
      "3-2-1(2)",
      "3-2-2(2)",
      "3-2-3(2)",
      "Total(40)",
    ];
    const rows = responses.map((r) => [
      r.id,
      r.name,
      r.scores?.score_1_1 || 0,
      r.scores?.score_2_1 || 0,
      r.scores?.score_2_2 || 0,
      r.scores?.score_3_1_step1 || 0,
      r.scores?.score_3_1_step2 || 0,
      r.scores?.score_3_1_step3 || 0,
      r.scores?.score_3_2_bio || 0,
      r.scores?.score_3_2_env || 0,
      r.scores?.score_3_2_social || 0,
      r.scores?.total || 0,
    ]);

    const csvContent =
      [headers, ...rows].map((row) => row.join(",")).join("\n");

    const blob = new Blob(["\ufeff" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "recall_scores.csv";
    link.click();
  };

  return (
    <div className="app-root">
      <div className="header-card">
        <h1>Recall Task 채점 시스템</h1>
        <p>원문 기반 회상 과제 자동/반자동 채점 도구</p>
      </div>

      <div className="main-card">
        {/* 탭 */}
        <div className="tabs">
          <button
            onClick={() => setActiveTab("setup")}
            className={activeTab === "setup" ? "tab active" : "tab"}
          >
            1. 설정
          </button>
          <button
            onClick={() => setActiveTab("responses")}
            className={activeTab === "responses" ? "tab active" : "tab"}
          >
            2. 응답 입력
          </button>
          <button
            onClick={() => setActiveTab("results")}
            className={activeTab === "results" ? "tab active" : "tab"}
          >
            3. 채점 결과
          </button>
        </div>

        {/* 설정 탭 */}
        {activeTab === "setup" && (
          <div className="tab-body">
            <section>
              <h2>원문 입력</h2>
              <textarea
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="채점 기준이 될 원문을 붙여넣으세요..."
              />
              <button onClick={extractKeywords} className="btn primary">
                키워드 자동 추출 (50개)
              </button>
            </section>

            <section>
              <h2>핵심 키워드 목록</h2>
              <textarea
                value={keywordsList.join(", ")}
                onChange={(e) =>
                  setKeywordsList(
                    e.target.value
                      .split(",")
                      .map((k) => k.trim())
                      .filter((k) => k)
                  )
                }
                placeholder="쉼표로 구분된 키워드 목록..."
              />
              <p className="help-text">
                현재 <b>{keywordsList.length}</b>개 키워드
              </p>
            </section>

            <section>
              <div className="section-header">
                <h2>핵심 개념 카테고리 (2-1 채점용)</h2>
                <button onClick={addCategory} className="btn green small">
                  <Plus size={16} /> 추가
                </button>
              </div>
              <div className="category-list">
                {categories.map((cat, idx) => (
                  <div key={cat.id} className="category-row">
                    <span className="cat-index">{idx + 1}</span>
                    <input
                      value={cat.name}
                      onChange={(e) => {
                        const newCats = [...categories];
                        newCats[idx].name = e.target.value;
                        setCategories(newCats);
                      }}
                      className="cat-name"
                      placeholder="카테고리명"
                    />
                    <input
                      value={cat.keywords}
                      onChange={(e) => {
                        const newCats = [...categories];
                        newCats[idx].keywords = e.target.value;
                        setCategories(newCats);
                      }}
                      className="cat-keywords"
                      placeholder="해당 키워드 (쉼표 구분)"
                    />
                    <button
                      onClick={() =>
                        setCategories(categories.filter((c) => c.id !== cat.id))
                      }
                      className="icon-btn danger"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 응답 입력 탭 */}
        {activeTab === "responses" && (
          <div className="tab-body">
            <div className="toolbar">
              <h2>응답 데이터 입력</h2>
              <div className="toolbar-buttons">
                <button onClick={addResponse} className="btn green">
                  <Plus size={18} /> 응답 추가
                </button>
                <button onClick={scoreAllResponses} className="btn primary">
                  <CheckCircle size={18} /> 전체 채점
                </button>
              </div>
            </div>

            <div className="response-list">
              {responses.map((response) => (
                <div key={response.id} className="response-card">
                  <div className="response-header">
                    <input
                      value={response.name}
                      onChange={(e) =>
                        setResponses(
                          responses.map((r) =>
                            r.id === response.id
                              ? { ...r, name: e.target.value }
                              : r
                          )
                        )
                      }
                      className="response-title"
                    />
                    <button
                      onClick={() => deleteResponse(response.id)}
                      className="icon-btn danger"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                  <textarea
                    value={response.text}
                    onChange={(e) =>
                      setResponses(
                        responses.map((r) =>
                          r.id === response.id
                            ? { ...r, text: e.target.value }
                            : r
                        )
                      )
                    }
                    className="response-textarea"
                    placeholder="피험자 회상 응답을 붙여넣으세요..."
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 결과 탭 */}
        {activeTab === "results" && (
          <div className="tab-body">
            <div className="toolbar">
              <h2>채점 결과</h2>
              <button onClick={exportToCSV} className="btn green">
                <Download size={18} /> CSV 다운로드
              </button>
            </div>

            <div className="guide-box">
              <h3>📋 채점표 구조 (총 40점)</h3>
              <ul>
                <li>
                  <b>1. 양적 회상 (15점)</b> – 1-1 핵심 단어 재현율 (자동)
                </li>
                <li>
                  <b>2. 질적 회상 (10점)</b> – 2-1 핵심 개념(자동 7점) + 2-2
                  정량 정보(수동 3점)
                </li>
                <li>
                  <b>3. 구조적 이해 (15점)</b> – 3-1 인과 사슬(수동 9점) + 3-2
                  다층적 영향(수동 6점)
                </li>
              </ul>
            </div>

            <div className="results-list">
              {responses.map((response) => (
                <div key={response.id} className="result-card">
                  <h3>{response.name}</h3>

                  <div className="auto-score-grid">
                    <div className="score-box green">
                      <p className="label">1-1. 핵심 단어 재현율</p>
                      <p className="score">
                        {response.scores?.score_1_1 || 0}
                        <span>/15점</span>
                      </p>
                      <p className="sub">
                        매칭: {response.scores?.matchedCount || 0}개
                      </p>
                    </div>

                    <div className="score-box blue">
                      <p className="label">2-1. 핵심 개념</p>
                      <p className="score">
                        {response.scores?.score_2_1 || 0}
                        <span>/7점</span>
                      </p>
                      <p className="sub">
                        {response.scores?.categoryDetails &&
                          response.scores.categoryDetails.map((cat, idx) => (
                            <span
                              key={idx}
                              className={
                                cat.matched ? "tag tag-ok" : "tag tag-miss"
                              }
                            >
                              {cat.name}
                            </span>
                          ))}
                      </p>
                    </div>
                  </div>

                  {/* 수동 입력 */}
                  <div className="manual-grid">
                    <div>
                      <label>2-2. 정량정보 (/3)</label>
                      <input
                        type="number"
                        min="0"
                        max="3"
                        value={response.scores?.score_2_2 || 0}
                        onChange={(e) =>
                          updateManualScore(
                            response.id,
                            "score_2_2",
                            e.target.value
                          )
                        }
                      />
                    </div>
                    <div>
                      <label>3-1-1. 1단계 인과 (/3)</label>
                      <input
                        type="number"
                        min="0"
                        max="3"
                        value={response.scores?.score_3_1_step1 || 0}
                        onChange={(e) =>
                          updateManualScore(
                            response.id,
                            "score_3_1_step1",
                            e.target.value
                          )
                        }
                      />
                    </div>
                    <div>
                      <label>3-1-2. 2단계 인과 (/3)</label>
                      <input
                        type="number"
                        min="0"
                        max="3"
                        value={response.scores?.score_3_1_step2 || 0}
                        onChange={(e) =>
                          updateManualScore(
                            response.id,
                            "score_3_1_step2",
                            e.target.value
                          )
                        }
                      />
                    </div>
                    <div>
                      <label>3-1-3. 3단계 인과 (/3)</label>
                      <input
                        type="number"
                        min="0"
                        max="3"
                        value={response.scores?.score_3_1_step3 || 0}
                        onChange={(e) =>
                          updateManualScore(
                            response.id,
                            "score_3_1_step3",
                            e.target.value
                          )
                        }
                      />
                    </div>
                    <div>
                      <label>3-2-1. 생물학적 (/2)</label>
                      <input
                        type="number"
                        min="0"
                        max="2"
                        value={response.scores?.score_3_2_bio || 0}
                        onChange={(e) =>
                          updateManualScore(
                            response.id,
                            "score_3_2_bio",
                            e.target.value
                          )
                        }
                      />
                    </div>
                    <div>
                      <label>3-2-2. 환경·작물 (/2)</label>
                      <input
                        type="number"
                        min="0"
                        max="2"
                        value={response.scores?.score_3_2_env || 0}
                        onChange={(e) =>
                          updateManualScore(
                            response.id,
                            "score_3_2_env",
                            e.target.value
                          )
                        }
                      />
                    </div>
                    <div>
                      <label>3-2-3. 사회경제 (/2)</label>
                      <input
                        type="number"
                        min="0"
                        max="2"
                        value={response.scores?.score_3_2_social || 0}
                        onChange={(e) =>
                          updateManualScore(
                            response.id,
                            "score_3_2_social",
                            e.target.value
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="total-box">
                    <p>총점</p>
                    <p className="total-score">
                      {response.scores?.total || 0}
                      <span>/40점</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="guide-card">
        <h2>📖 사용 가이드</h2>
        <ol>
          <li>원문 텍스트를 입력하고 키워드를 자동 추출하거나 직접 수정한다.</li>
          <li>핵심 개념 카테고리와 각 카테고리의 키워드를 설정한다.</li>
          <li>피험자 회상 응답들을 입력한다.</li>
          <li>“전체 채점”을 눌러 자동 채점 후, 결과 탭에서 수동 점수를 입력한다.</li>
          <li>CSV로 내보내기 하여 엑셀/R로 분석한다.</li>
        </ol>
      </div>
    </div>
  );
};

export default RecallScoringSystem;

