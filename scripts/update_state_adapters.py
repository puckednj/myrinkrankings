from pathlib import Path

content = '''from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class StateAdapterSpec:
    state: str
    timezone: str = "America/New_York"
    default_sync: bool = False
    seed_domains: tuple[str, ...] = field(default_factory=tuple)
    notes: str = ""


DEFAULT_STATE_SPECS: dict[str, StateAdapterSpec] = {
    "NJ": StateAdapterSpec(
        state="NJ",
        timezone="America/New_York",
        default_sync=True,
        seed_domains=("essexcountyparks.org", "warinancopark.com", "icehousenj.com", "hollydellicearena.com"),
        notes="Primary state bundle; run --deep-dive separately for discovery.",
    ),
    "PA": StateAdapterSpec(
        state="PA",
        timezone="America/New_York",
        default_sync=False,
        seed_domains=("iceworks.net", "skatetown.com", "revolutionice.com"),
        notes="Neighboring PA discovery targets using shared schedule_utils.",
    ),
    "NY": StateAdapterSpec(
        state="NY",
        timezone="America/New_York",
        default_sync=False,
        seed_domains=("chelseapiers.com", "cityice.com", "worldice.com"),
        notes="Neighboring NY discovery targets using shared schedule_utils.",
    ),
    "CT": StateAdapterSpec(
        state="CT",
        timezone="America/New_York",
        default_sync=False,
        seed_domains=("chelseapiersct.com", "northfordice.com", "isportsenter.com"),
        notes="Neighboring CT discovery targets using shared schedule_utils.",
    ),
}


def get_state_spec(state: str) -> StateAdapterSpec:
    code = state.strip().upper()
    return DEFAULT_STATE_SPECS.get(code, StateAdapterSpec(state=code))
'''

Path("scripts/state_adapters.py").write_text(content, encoding="utf-8")
print("UPDATED_STATE_ADAPTERS")
