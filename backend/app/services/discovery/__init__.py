"""Process Discovery: gemeinsame Schnittstelle und verfügbare Verfahren."""

from app.services.discovery.base import DiscoveryAlgorithm, DiscoveryParams, ProcessGraph
from app.services.discovery.dfg import DirectlyFollowsDiscovery

# Registry: weitere Verfahren (z. B. Heuristic Miner) werden hier ergänzt.
ALGORITHMS: dict[str, DiscoveryAlgorithm] = {
    "dfg": DirectlyFollowsDiscovery(),
}

__all__ = ["ALGORITHMS", "DiscoveryAlgorithm", "DiscoveryParams", "ProcessGraph"]
