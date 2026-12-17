from __future__ import annotations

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
        notes="Primary state bundle; active high-school hockey season limits drop-in ice until post-season.",
    ),
    "NY": StateAdapterSpec(
        state="NY",
        timezone="America/New_York",
        default_sync=True,
        seed_domains=("chelseapiers.com", "cityicepavilion.com", "worldice.com"),
        notes="NY expansion bundle; expects tighter winter slots during high-school season and post-season surge.",
    ),
    "PA": StateAdapterSpec(
        state="PA",
        timezone="America/New_York",
        default_sync=True,
        seed_domains=("iceworks.net", "skatetown.com", "revolutionice.com"),
        notes="PA expansion bundle; expects tighter winter slots during high-school season and post-season surge.",
    ),
    "CT": StateAdapterSpec(
        state="CT",
        timezone="America/New_York",
        default_sync=True,
        seed_domains=("chelseapiersct.com", "northfordice.com", "isportsenter.com"),
        notes="CT expansion bundle; expects tighter winter slots during high-school season and post-season surge.",
    ),
    "MA": StateAdapterSpec(
        state="MA",
        timezone="America/New_York",
        default_sync=True,
        seed_domains=(),
        notes="MA expansion bundle; high rink density with seasonal high-school ice constraints.",
    ),
    "IL": StateAdapterSpec(state="IL", timezone="America/Chicago", default_sync=False, notes="Midwest US expansion target."),
    "MI": StateAdapterSpec(state="MI", timezone="America/Detroit", default_sync=False, notes="High-density hockey state; post-season surge expected."),
    "FL": StateAdapterSpec(state="FL", timezone="America/New_York", default_sync=False, notes="Year-round rink schedule expansion target."),
    "CA": StateAdapterSpec(state="CA", timezone="America/Los_Angeles", default_sync=False, notes="West Coast US expansion target."),
    "CO": StateAdapterSpec(state="CO", timezone="America/Denver", default_sync=False, notes="Mountain West US expansion target."),
    "MN": StateAdapterSpec(state="MN", timezone="America/Chicago", default_sync=False, notes="High-density hockey state with seasonal winter/post-season shifts."),
    "OH": StateAdapterSpec(state="OH", timezone="America/New_York", default_sync=False, notes="Midwest US expansion target."),
    "NH": StateAdapterSpec(state="NH", timezone="America/New_York", default_sync=False, notes="New England expansion target."),
    "RI": StateAdapterSpec(state="RI", timezone="America/New_York", default_sync=False, notes="New England expansion target."),
    "WI": StateAdapterSpec(state="WI", timezone="America/Chicago", default_sync=False, notes="Midwest US expansion target."),
    "ON": StateAdapterSpec(state="ON", timezone="America/Toronto", default_sync=False, notes="Ontario (Canada) province expansion target."),
    "QC": StateAdapterSpec(state="QC", timezone="America/Toronto", default_sync=False, notes="Quebec (Canada) province expansion target."),
    "BC": StateAdapterSpec(state="BC", timezone="America/Vancouver", default_sync=False, notes="British Columbia (Canada) province expansion target."),
}


def get_state_spec(state: str) -> StateAdapterSpec:
    code = state.strip().upper()
    return DEFAULT_STATE_SPECS.get(code, StateAdapterSpec(state=code))


def enabled_states() -> list[str]:
    return [code for code, spec in DEFAULT_STATE_SPECS.items() if spec.default_sync]
