"""Minimal stub so ragas can install on Python 3.14 without a real scikit-network wheel.

Only faithfulness / answer_relevancy / context_precision / context_recall are used;
those code paths do not import sknetwork. Graph-based ragas metrics would fail here.
"""

__version__ = "0.33.5"
