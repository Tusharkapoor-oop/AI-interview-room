"""
agents/code_review_agent.py — CodeReviewAgent Spoke
Specialist agent that evaluates code submitted from the candidate IDE.
Uses OpenAI to assess:
  - Correctness (does it solve the stated problem?)
  - Time/space complexity
  - Edge case handling
  - Code quality & idiomatic style
  - Potential cheating signals (copy-paste from known solutions)
Returns a typed CodeReviewResult artifact.
"""
import hashlib
import json
import logging
from dataclasses import dataclass, field
from datetime import UTC, datetime

from .utils import get_ai_model

log = logging.getLogger("aegis.code_review_agent")

# ── Known LeetCode/HackerRank solution hashes (simplified cheating detection)
# In production: compare embeddings against a vector DB of known solutions
# TODO: Populate from solution database at startup (e.g., ./scripts/load_solution_hashes.py)
KNOWN_SOLUTIONS_HASHES: set = set()
if not KNOWN_SOLUTIONS_HASHES:
    log.warning(
        "KNOWN_SOLUTIONS_HASHES is empty — plagiarism detection is disabled. "
        "Run scripts/load_solution_hashes.py to populate."
    )


@dataclass
class CodeReviewResult:
    session_id:    str
    language:      str
    code:          str
    score:         int        # 0-100
    complexity:    str        # e.g. "O(n log n)"
    correctness:   str        # CORRECT | PARTIAL | INCORRECT
    quality:       str        # EXCELLENT | GOOD | FAIR | POOR
    feedback:      str
    cheating_flag: bool = False
    cheating_note: str  = ""
    timestamp:     str  = field(default_factory=lambda: datetime.now(UTC).isoformat())

    def to_dict(self) -> dict:
        return {
            "session_id":    self.session_id,
            "language":      self.language,
            "code_hash":     hashlib.sha256(self.code.encode()).hexdigest()[:16],
            "score":         self.score,
            "complexity":    self.complexity,
            "correctness":   self.correctness,
            "quality":       self.quality,
            "feedback":      self.feedback,
            "cheating_flag": self.cheating_flag,
            "cheating_note": self.cheating_note,
            "timestamp":     self.timestamp,
        }


class CodeReviewAgent:
    """
    Spoke agent: Code review specialist.
    Called by the Hub when a candidate submits code from the IDE.
    """

    REVIEW_SYSTEM = """You are a principal-level code reviewer for Aegis Interview Room.
Evaluate the submitted code objectively and precisely.

Return ONLY a JSON object with this exact schema:
{
  "score": <int 0-100>,
  "complexity": "<time complexity e.g. O(n)>",
  "correctness": "<CORRECT|PARTIAL|INCORRECT>",
  "quality": "<EXCELLENT|GOOD|FAIR|POOR>",
  "feedback": "<2-4 sentence constructive feedback>"
}

Be honest — do not be overly generous. Assess: correctness, edge cases, complexity, readability."""

    def __init__(self, session_id: str, ai_client=None):
        self.session_id = session_id
        self.ai_client  = ai_client
        log.info("[CodeReviewAgent] Initialized for session %s", session_id)

    def _check_plagiarism(self, code: str) -> tuple[bool, str]:
        """Naive hash-based plagiarism check. Production: embedding similarity search."""
        code_hash = hashlib.sha256(code.strip().encode()).hexdigest()
        if code_hash in KNOWN_SOLUTIONS_HASHES:
            return True, "Code hash matches a known solution from public repositories."
        # Check for suspiciously short time-to-solve (heuristic)
        return False, ""

    async def review(self, code: str, language: str, question: str) -> CodeReviewResult:
        """
        ReAct pattern:
          Thought: what question was asked? what language?
          Action:  call AI review API
          Obs:     parse result into typed CodeReviewResult
        """
        log.info("[CodeReviewAgent] Reviewing %s code (%d chars)", language, len(code))

        # Plagiarism check (fast, runs first)
        is_plagiarised, cheat_note = self._check_plagiarism(code)

        if self.ai_client:
            try:
                prompt = (
                    f"Language: {language}\n"
                    f"Question: {question}\n\n"
                    f"Code:\n```{language}\n{code}\n```"
                )
                resp = await self.ai_client.chat.completions.create(
                    model=get_ai_model(),
                    messages=[
                        {"role": "system",  "content": self.REVIEW_SYSTEM},
                        {"role": "user",    "content": prompt},
                    ],
                    max_tokens=300,
                    temperature=0.2,
                    response_format={"type": "json_object"},
                )
                raw_content = (resp.choices[0].message.content or "").strip()
                if raw_content.startswith("```"):
                    # Strip markdown code fences (e.g. ```json ... ```)
                    lines = raw_content.splitlines()
                    if len(lines) >= 2 and lines[-1].strip().startswith("```"):
                        raw_content = "\n".join(lines[1:-1])
                    elif "```" in raw_content[3:]:
                        raw_content = raw_content[3:].split("```")[0]
                    if raw_content.strip().startswith("json"):
                        raw_content = raw_content.strip()[4:].strip()
                data = json.loads(raw_content)
                return CodeReviewResult(
                    session_id    = self.session_id,
                    language      = language,
                    code          = code,
                    score         = int(data.get("score", 70)),
                    complexity    = data.get("complexity", "Unknown"),
                    correctness   = data.get("correctness", "PARTIAL"),
                    quality       = data.get("quality", "GOOD"),
                    feedback      = data.get("feedback", ""),
                    cheating_flag = is_plagiarised,
                    cheating_note = cheat_note,
                )
            except Exception as e:
                log.warning("[CodeReviewAgent] AI review failed: %s", e)

        # Offline fallback — explicitly NOT a pass. A failed AI review must
        # not fabricate a passing score (75) for unreviewed code.
        return CodeReviewResult(
            session_id    = self.session_id,
            language      = language,
            code          = code,
            score         = 0,
            complexity    = "Unknown",
            correctness   = "UNKNOWN",
            quality       = "UNKNOWN",
            feedback      = "Code review unavailable (AI error or offline). Score withheld pending manual review.",
            cheating_flag = is_plagiarised,
            cheating_note = cheat_note,
        )
