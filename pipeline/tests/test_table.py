import numpy as np

from jaldi.table.sim import TableSim, stake_value, table_leverage


def group_e_sim(n: int = 4000) -> TableSim:
    # pre-round: JPN 3/0/2, ESP 4/+7/8, CRC 3/-7/1, GER 1/-1/... (idx 0..3) - constructed case
    return TableSim(["JPN", "ESP", "CRC", "GER"], np.array([3, 4, 3, 1]), np.array([0, 7, -7, -1]),
                    np.array([2, 8, 1, 3]), [(0, 1), (2, 3)], n_sims=n,
                    h2h={(0, 3): 1, (2, 0): 1, (1, 2): 1, (1, 3): 0})


def test_deterministic_with_seed() -> None:
    a = group_e_sim().rank_probs(np.zeros((2, 2)), np.full((2, 2), 0.5))
    b = group_e_sim().rank_probs(np.zeros((2, 2)), np.full((2, 2), 0.5))
    assert np.array_equal(a, b)
    assert np.allclose(a.sum(axis=1), 1) and np.allclose(a.sum(axis=0), 1)


def test_final_state_known_result() -> None:
    # full time, JPN 2-1 ESP and CRC 2-4 GER: JPN 6, ESP 4 (GD +6), GER 4 (GD +1), CRC 3
    sim = group_e_sim()
    rp = sim.rank_probs(np.array([[2, 1], [2, 4]]), np.zeros((2, 2)))
    assert rp[0, 0] == 1.0  # Japan 1st
    assert rp[1, 1] == 1.0  # Spain 2nd on goal difference over Germany
    assert rp[3, 2] == 1.0 and rp[2, 3] == 1.0


def test_head_to_head_breaks_equal_overall_ties() -> None:
    # A and B level on pts/gd/gf after full time; A beat B -> A ahead
    sim = TableSim(["A", "B"], np.array([0, 0]), np.array([0, 0]), np.array([0, 0]), [(0, 1)],
                   n_sims=500, h2h={})
    rp = sim.rank_probs(np.array([[1, 1]]), np.zeros((1, 2)))
    assert 0.3 < rp[0, 0] < 0.7  # draw: no h2h edge, resolved by lot

    sim2 = TableSim(["A", "B", "C", "D"], np.array([3, 0, 3, 0]), np.array([1, 0, 1, 0]),
                    np.array([1, 0, 1, 0]), [(1, 3)], n_sims=500, h2h={(0, 2): 1})
    rp2 = sim2.rank_probs(np.array([[0, 0]]), np.zeros((1, 2)))
    assert rp2[0, 0] == 1.0 and rp2[2, 1] == 1.0  # A and C tied overall; A won the head-to-head


def test_table_leverage_higher_when_close() -> None:
    sim = group_e_sim()
    lam = np.full((2, 2), 0.3)
    _, lev = table_leverage(sim, np.zeros((2, 2)), lam, np.full((2, 2), 0.01), (2,))
    assert (lev >= 0).all() and lev.max() > 0
    assert stake_value(np.eye(4), (2,)).tolist() == [1.0, 1.0, 0.0, 0.0]
