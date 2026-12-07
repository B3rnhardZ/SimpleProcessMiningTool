import pytest

from app.services.conformance import align, compare_to_reference
from app.services.conformance.variant_comparison import compare
from app.services.variants import VariantInfo, variant_id


def info(activities: str, cases: int = 1, rank: int = 1) -> VariantInfo:
    acts = activities.split()
    return VariantInfo(variant_id(tuple(acts)), rank, acts, cases, 0, 0, 0, 0)


def kinds(reference: str, variant: str) -> list[tuple[str, str]]:
    return [(s.kind, s.activity) for s in compare(info(reference), info(variant)).steps]


def test_align_identical() -> None:
    assert align(["A", "B"], ["A", "B"]) == [("match", "A"), ("match", "B")]


def test_align_is_deterministic_missing_before_extra() -> None:
    assert align(["A", "B", "D"], ["A", "C", "D"]) == [("match", "A"), ("missing", "B"), ("extra", "C"), ("match", "D")]


def test_identical_variant() -> None:
    result = compare(info("A B C"), info("A B C"))
    assert result.similarity == 1.0
    assert result.is_reference
    assert all(s.kind == "match" for s in result.steps)


def test_missing_step() -> None:
    result = compare(info("A B C"), info("A C"))
    assert result.deviations.missing == ["B"]
    assert result.similarity == pytest.approx(2 * 2 / 5)
    assert ("missing", "B") in kinds("A B C", "A C")


def test_extra_step() -> None:
    result = compare(info("A C"), info("A X C"))
    assert result.deviations.extra == ["X"]
    assert kinds("A C", "A X C") == [("match", "A"), ("extra", "X"), ("match", "C")]


def test_repeated_steps() -> None:
    result = compare(info("A B C"), info("A B B C"))
    assert result.deviations.repeated == ["B"]
    assert result.deviations.extra == []
    assert ("repeated", "B") in kinds("A B C", "A B B C")


def test_swapped_steps() -> None:
    result = compare(info("A B C D"), info("A C B D"))
    assert result.deviations.swapped == ["B"] or result.deviations.swapped == ["C"]
    assert result.deviations.missing == []
    assert result.deviations.extra == []
    assert {k for k, _ in kinds("A B C D", "A C B D")} == {"match", "swapped"}


def test_completely_different() -> None:
    result = compare(info("A B"), info("X Y"))
    assert result.similarity == 0
    assert result.deviations.missing == ["A", "B"]
    assert result.deviations.extra == ["X", "Y"]


def test_compare_to_reference_defaults_to_most_frequent() -> None:
    variants = [info("A B C", cases=6, rank=1), info("A C", cases=3, rank=2), info("A X C", cases=1, rank=3)]
    result = compare_to_reference(variants)
    assert result.reference.activities == ["A", "B", "C"]
    assert (result.total_cases, result.conforming_cases) == (10, 6)
    expected = (6 * 1.0 + 3 * (4 / 5) + 1 * (4 / 6)) / 10
    assert result.mean_similarity == pytest.approx(expected)
    assert [c.is_reference for c in result.comparisons] == [True, False, False]


def test_compare_to_chosen_reference() -> None:
    variants = [info("A B C", cases=6), info("A C", cases=3, rank=2)]
    result = compare_to_reference(variants, variants[1].id)
    assert result.reference.activities == ["A", "C"]
    assert result.conforming_cases == 3


def test_unknown_reference_falls_back_to_most_frequent() -> None:
    variants = [info("A B C", cases=6), info("A C", cases=3, rank=2)]
    assert compare_to_reference(variants, "gibtsnicht").reference.activities == ["A", "B", "C"]


def test_no_variants() -> None:
    assert compare_to_reference([]) is None
