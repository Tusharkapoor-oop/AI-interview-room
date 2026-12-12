"""
agents/__init__.py
Aegis Multi-Agent Orchestration Package
Hub-Spoke pattern: Aria (Hub) + specialist spoke agents
"""
from .audio_agent import AudioAgent
from .baseline_agent import BaselineAgentEvaluator
from .bias_agent import BiasAuditAgent
from .circuit_breaker import AgentCircuitBreaker
from .code_review_agent import CodeReviewAgent
from .continuous_verifier import ContinuousVerifier
from .cv_agent import CVAgent
from .deepfake_agent import DeepfakeAgentEvaluator
from .forensic_engine import (
    ForensicObservation,
    KinematicGazeLivenessEngine,
    KSTestBaselineEngine,
    PLRrPPGLivenessEngine,
    WhitespaceFixationDetector,
)
from .fraud_agent import FraudAgent
from .fusion import CANONICAL_FUSION_WEIGHTS, FusionEngine
from .fusion_agent import FusionAgentEvaluator
from .gaze_agent import GazeAgentEvaluator
from .hub import AegisHub
from .kinematic_agent import KinematicAgentEvaluator
from .ks_test import evaluate_baseline_divergence
from .liveness_agent import LivenessAgentEvaluator
from .memory_agent import MemoryAgent
from .security_engine import (
    GestureRecognitionEngine,
    HybridGazeTracker,
    KSAnomalyDetector,
    LivenessVerifier,
)

__all__ = [
    "CANONICAL_FUSION_WEIGHTS",
    "AegisHub",
    "AgentCircuitBreaker",
    "AudioAgent",
    "BaselineAgentEvaluator",
    "BiasAuditAgent",
    "CVAgent",
    "CodeReviewAgent",
    "ContinuousVerifier",
    "DeepfakeAgentEvaluator",
    "ForensicObservation",
    "FraudAgent",
    "FusionAgentEvaluator",
    "FusionEngine",
    "GazeAgentEvaluator",
    "GestureRecognitionEngine",
    "HybridGazeTracker",
    "KSAnomalyDetector",
    "KSTestBaselineEngine",
    "KinematicAgentEvaluator",
    "KinematicGazeLivenessEngine",
    "LivenessAgentEvaluator",
    "LivenessVerifier",
    "MemoryAgent",
    "PLRrPPGLivenessEngine",
    "WhitespaceFixationDetector",
    "evaluate_baseline_divergence",
]
