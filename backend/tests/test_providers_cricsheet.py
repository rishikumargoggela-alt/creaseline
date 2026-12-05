import io
import json
import zipfile

from app.providers.cricsheet import parse_cricsheet_match, parse_cricsheet_zip_batch, parse_people_csv


SAMPLE_CRICSHEET_JSON = {
    "info": {
        "balls_per_over": 6,
        "city": "Mumbai",
        "dates": ["2026-03-15"],
        "event": {"name": "Indian Premier League", "stage": "Final"},
        "gender": "male",
        "match_type": "T20",
        "outcome": {"winner": "Mumbai Indians", "by": {"runs": 12}},
        "overs": 20,
        "season": "2026",
        "teams": ["Mumbai Indians", "Chennai Super Kings"],
        "toss": {"decision": "bat", "winner": "Mumbai Indians"},
        "venue": "Wankhede Stadium",
    },
    "innings": [
        {
            "team": "Mumbai Indians",
            "overs": [
                {
                    "over": 0,
                    "deliveries": [
                        {
                            "batter": "R Sharma",
                            "bowler": "D Chahar",
                            "non_striker": "I Kishan",
                            "runs": {"batter": 4, "extras": 0, "total": 4},
                        },
                        {
                            "batter": "R Sharma",
                            "bowler": "D Chahar",
                            "non_striker": "I Kishan",
                            "runs": {"batter": 0, "extras": 0, "total": 0},
                            "wickets": [{"kind": "bowled", "player_out": "R Sharma"}],
                        },
                    ],
                }
            ],
        }
    ],
}


def test_parse_cricsheet_match_computes_scorecard_and_deliveries():
    m = parse_cricsheet_match(SAMPLE_CRICSHEET_JSON, external_id="cs_12345")
    assert m.source_provider == "cricsheet"
    assert m.status == "RESULT"
    assert m.result_text == "Mumbai Indians won by 12 runs"
    assert m.data_availability == "BALL_BY_BALL"
    assert len(m.innings) == 1
    assert m.innings[0].runs == 4
    assert m.innings[0].wickets == 1
    assert len(m.deliveries) == 2
    bat_entries = [e for e in m.innings[0].scorecard_entries if e.role == "BATTING"]
    assert bat_entries[0].player_name == "R Sharma"
    assert bat_entries[0].runs == 4
    assert bat_entries[0].dismissal_text == "bowled b D Chahar"


def test_cricsheet_zip_batch_pagination_and_skip_ids():
    """[FIXTURE] Bounded batching & restartable skip_external_ids over a zip archive."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        for mid in ["1001", "1002", "1003"]:
            zf.writestr(f"{mid}.json", json.dumps(SAMPLE_CRICSHEET_JSON))

    batch1, next1 = parse_cricsheet_zip_batch(buf.getvalue(), batch_size=1, offset=0, skip_external_ids={"1001"})
    assert len(batch1) == 1
    assert batch1[0].external_match_id == "1002"
    assert next1 == 1

    batch2, next2 = parse_cricsheet_zip_batch(buf.getvalue(), batch_size=2, offset=next1, skip_external_ids={"1001"})
    assert len(batch2) == 1
    assert batch2[0].external_match_id == "1003"
    assert next2 is None


def test_parse_people_csv_maps_identifiers():
    """[FIXTURE] Parse Cricsheet people.csv register into lowercase name -> registry_id."""
    csv_text = "identifier,name,unique_name,key_cricinfo\nba607b88,V Kohli,Virat Kohli,253802\n"
    mapping = parse_people_csv(csv_text)
    assert mapping["v kohli"] == "ba607b88"
    assert mapping["virat kohli"] == "ba607b88"
