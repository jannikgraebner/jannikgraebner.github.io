"""Writes the data of the three animations of the research page, public/research/*.bin, from the TyCHO scenes of the
talk "Machine Learning for Spacecraft Trajectory Generation" (Research/Presentations/talk-ml-trajectory-generation)
and of Auto_GNC (Research/Auto_GNC_project/Auto_GNC/results/tycho), which the scripts there render:

- reverse-diffusion.bin: scenes/build/diffusion-reverse-process.html of the talk (the reverse diffusion process of one
  GTO-to-halo sample next to the costate cloud in PCA space), and the final converged trajectory, which that scene
  leaves to the next slide, from Visualization/Diffusion_trajectory_videos/all_trajectories_seed_11.npz
- homotopy.bin: scenes/build/homotopy-steps.html of the talk (the homotopy from Jupiter-Europa to Saturn-Titan of
  Graebner and Beeson, JAS 73, 91, 2026, one step of h at a time)
- guidance.bin: a10_guidance_recovery_costates_heo_l1_halo_l1_final_seed0_sample0663_clean_kiosk.html of Auto_GNC
  (a recovery from a thrust outage with neural costate guidance: 4 queries, 3 replans, arrival)

Only the trajectory and sample data are taken over, thinned to what a browser animation needs; the site draws them
itself (src/lib/viz/). A pack is the magic "JGV1", the length of a JSON header (uint32, little-endian), the header,
padding to an even offset, and int16 arrays, each stored as round(value * scale); the header lists each array's
shape, scale, and offset from the start of the data, and the metadata of the animation.

Requires numpy, scipy, and pytycho (Research/tycho/src). Run from the root of the site after a new render of a scene:
    python3 scripts/research/export.py
RESEARCH points elsewhere than ~/Documents/PhD_Princeton/Research.
"""
from __future__ import annotations

import base64
import json
import os
import re
import struct
import sys
from pathlib import Path

import numpy as np
from scipy.optimize import linear_sum_assignment

RESEARCH = Path(os.environ.get("RESEARCH", Path.home() / "Documents/PhD_Princeton/Research"))
TALK = RESEARCH / "Presentations/talk-ml-trajectory-generation"
AUTO_GNC = RESEARCH / "Auto_GNC_project/Auto_GNC/results/tycho"
VIDEOS = RESEARCH / "Visualization/Diffusion_trajectory_videos"
OUT = Path(__file__).resolve().parents[2] / "public/research"

sys.path.insert(0, str(RESEARCH / "tycho/src"))
from pytycho.container import Container  # noqa: E402

MU_EM = 0.01215058560962404  # the Earth-Moon mass parameter of the scenes
TU_DAYS = 4.342479  # the Earth-Moon time unit in days


# --------------------------------------------------------------------------------------------------- reading scenes
def read_scene(path: Path) -> tuple[dict, Container]:
    """The scene spec and the data container of a TyCHO scene page."""
    page = path.read_text(encoding="utf-8")
    blocks = {}
    for m in re.finditer(r'<script type="application/octet-stream" data-tycho="(\w+)" data-encoding="base64">', page):
        end = page.index("</script>", m.end())
        blocks[m.group(1)] = base64.b64decode(page[m.end() : end].strip())
    return json.loads(blocks["scene"]), Container(blocks["data"])


def tracks(c: Container, name: str) -> list[np.ndarray]:
    offsets = c.view(f"{name}/offsets").astype(int)
    positions = c.view(f"{name}/positions")
    return [positions[offsets[i] : offsets[i + 1]] for i in range(len(offsets) - 1)]


def track_channel(c: Container, name: str, channel: str) -> list[np.ndarray]:
    offsets = c.view(f"{name}/offsets").astype(int)
    values = c.view(f"{name}/channels/{channel}")
    return [values[offsets[i] : offsets[i + 1]] for i in range(len(offsets) - 1)]


def thin(points: np.ndarray, count: int) -> np.ndarray:
    """count points of a polyline, evenly spaced along its length, ends kept."""
    p = np.asarray(points, dtype=float)
    if len(p) <= count:
        return p
    s = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    target = np.linspace(0.0, s[-1], count)
    return np.column_stack([np.interp(target, s, p[:, j]) for j in range(p.shape[1])])


# ---------------------------------------------------------------------------------------------------------- packing
class Pack:
    def __init__(self) -> None:
        self.arrays: dict[str, np.ndarray] = {}
        self.scales: dict[str, float] = {}

    def add(self, name: str, values, scale: float | None = None) -> None:
        a = np.asarray(values, dtype=float)
        peak = float(np.abs(a).max()) if a.size else 1.0
        # the largest power of two that keeps the values within int16
        self.scales[name] = scale or 2.0 ** np.floor(np.log2(32000 / max(peak, 1e-12)))
        self.arrays[name] = a

    def write(self, path: Path, meta: dict) -> None:
        header = {"meta": meta, "arrays": {}}
        chunks, offset = [], 0
        for name, a in self.arrays.items():
            q = np.clip(np.round(a * self.scales[name]), -32767, 32767).astype("<i2")
            header["arrays"][name] = {"shape": list(a.shape), "scale": self.scales[name], "offset": offset}
            chunks.append(q.tobytes())
            offset += q.nbytes
        text = json.dumps(header, separators=(",", ":")).encode()
        text += b" " * ((8 + len(text)) % 2)  # the int16 data start at an even offset
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"JGV1" + struct.pack("<I", len(text)) + text + b"".join(chunks))
        print(f"{path.relative_to(OUT.parents[1])}: {path.stat().st_size / 1024:.0f} KiB")


# --------------------------------------------------------------------------------------------- reverse diffusion
def reverse_diffusion() -> None:
    _, c = read_scene(TALK / "scenes/build/diffusion-reverse-process.html")
    pack = Pack()

    # the trajectory of every other kept step (each drawn from its step k = 1000 - n on), thinned to 200 points
    trajs = tracks(c, "trajectories")
    ks = [float(k[0]) for k in track_channel(c, "trajectories", "k")]
    keep = list(range(0, len(trajs), 2))
    if keep[-1] != len(trajs) - 1:
        keep.append(len(trajs) - 1)
    pack.add("traj", np.stack([thin(trajs[i], 200) for i in keep]))
    pack.add("traj_k", [ks[i] for i in keep], scale=16)

    # the final converged trajectory, the end of the video that the scene leaves to the next slide
    z = np.load(VIDEOS / "all_trajectories_seed_11.npz", allow_pickle=False)
    final = int(np.flatnonzero(z["traj_ids"] == -1)[0])
    pack.add("converged", thin(z["states"][final, : int(z["lengths"][final]), :2], 600))

    for name, count in (("gto", 1600), ("manifold", 130), ("halo", 60)):
        pack.add(name, thin(tracks(c, name)[0], count))

    # the converged trajectory ends on the stable manifold of the halo, which carries the spacecraft the rest of the
    # way: the arc of the manifold from that point to its end at the halo, which the animation traces at the end
    manifold, halo = tracks(c, "manifold")[0], tracks(c, "halo")[0]
    end = z["states"][final, int(z["lengths"][final]) - 1, :2]
    entry = int(np.argmin(np.linalg.norm(manifold - end, axis=1)))
    near_halo = lambda i: np.min(np.linalg.norm(halo - manifold[i], axis=1))  # noqa: E731
    arc = manifold[entry:] if near_halo(len(manifold) - 1) < near_halo(0) else manifold[: entry + 1][::-1]
    pack.add("arrival", thin(np.vstack([end, arc]), 120))
    pack.add("window", tracks(c, "window")[0])

    # the costate cloud in the display box of the PCA panel (4 x 4 x 3 about its center), 600 of its 1500 samples, at
    # every step it keeps up to k = 100 and every other one after, where it barely moves
    cloud = tracks(c, "cloud")
    steps = track_channel(c, "cloud", "k")[0]
    chosen_steps = [i for i, k in enumerate(steps) if k < 100 or i % 2 == 0 or i == len(steps) - 1]
    members = np.sort(np.random.default_rng(1).choice(len(cloud), 600, replace=False))
    pack.add("cloud", np.stack([cloud[m][chosen_steps] for m in members], axis=1))  # steps x samples x 3
    pack.add("cloud_k", steps[chosen_steps], scale=16)

    # the costates of the sample on the left, in red among the cloud, at the same steps
    pick, pick_k = tracks(c, "pick")[0], track_channel(c, "pick", "k")[0]
    pack.add("pick", np.column_stack([np.interp(steps[chosen_steps], pick_k, pick[:, j]) for j in range(3)]))

    pack.write(
        OUT / "reverse-diffusion.bin",
        {"mu": MU_EM, "box": [4, 4, 3], "axes": ["PC1", "PC2", "PC3"]},
    )


# ------------------------------------------------------------------------------------------------------- homotopy
def homotopy() -> None:
    scene, c = read_scene(TALK / "scenes/build/homotopy-steps.html")
    pack = Pack()
    h = c.view("transfers/parameters/h")
    revolutions = c.view("transfers/parameters/revolutions")
    pack.add("initial", np.stack([thin(t, 240) for t in tracks(c, "initial-dro")]))
    pack.add("target", np.stack([thin(t, 160) for t in tracks(c, "target-dro")]))
    pack.add("transfer", np.stack([thin(t, 900) for t in tracks(c, "transfers")]))

    # the feasible samples of each step, 900 of them, ordered so that sample j of a step is the one of the next step
    # nearest to it (an optimal assignment in the box of the plot), so that the cloud moves rather than flickers
    box = tracks(c, "plot-box")[0]
    lo, hi = box.min(axis=0), box.max(axis=0)
    rng = np.random.default_rng(2)
    clouds = [s[rng.choice(len(s), 900, replace=False)] for s in tracks(c, "samples")]
    for i in range(1, len(clouds)):
        a, b = (clouds[i - 1] - lo) / (hi - lo), (clouds[i] - lo) / (hi - lo)
        cost = ((a[:, None, :] - b[None, :, :]) ** 2).sum(axis=2)
        _, order = linear_sum_assignment(cost)
        clouds[i] = clouds[i][order]
    pack.add("samples", np.stack(clouds))

    # the Pareto-optimal samples of each step, sorted by shooting time, padded to one length with their last point
    fronts = [p[np.argsort(p[:, 0])] for p in tracks(c, "pareto")]
    width = max(len(f) for f in fronts)
    pack.add("pareto", np.stack([np.vstack([f, np.repeat(f[-1:], width - len(f), axis=0)]) for f in fronts]))
    pack.add("pareto_n", [len(f) for f in fronts], scale=1)
    pack.add("pick", np.stack([p[0] for p in tracks(c, "picks")]))

    pack.write(
        OUT / "homotopy.bin",
        {
            "h": h.round(2).tolist(),
            "revolutions": revolutions.round().astype(int).tolist(),
            "plot": {"x": [float(lo[0]), float(hi[0])], "y": [float(lo[1]), float(hi[1])]},
            "systems": ["Jupiter–Europa", "Saturn–Titan"],
        },
    )


# ------------------------------------------------------------------------------------------------------- guidance
def guidance() -> None:
    _, c = read_scene(AUTO_GNC / "a10_guidance_recovery_costates_heo_l1_halo_l1_final_seed0_sample0663_clean_kiosk.html")
    pack = Pack()
    recovery = tracks(c, "recovery")[0]
    e = track_channel(c, "recovery", "e")[0]
    switching = track_channel(c, "recovery", "S")[0]
    pack.add("nominal", thin(tracks(c, "nominal")[0], 700))
    pack.add("flown", tracks(c, "flown")[0])
    pack.add("outage", tracks(c, "outage")[0])
    pack.add("recovery", recovery)
    pack.add("recovery_e", e, scale=4096)
    # the switching function: the engine thrusts where it is positive
    pack.add("recovery_thrust", (switching > 0).astype(float), scale=1)
    pack.add("initial", thin(tracks(c, "heo_orbit")[0], 240))
    pack.add("target", thin(tracks(c, "target_orbit")[0], 240))
    queries = tracks(c, "nn_queries")[0]
    pack.add("queries", queries)
    # the elapsed time of each query on the recovery, where the recovery passes nearest to it
    query_e = [float(e[np.argmin(np.linalg.norm(recovery - q, axis=1))]) for q in queries]
    pack.add("query_e", query_e, scale=4096)
    pack.add("l1", tracks(c, "libration")[0][:1])

    # the time of the first query in days, from the query lines of the costate plots, so that the clock reads in days
    first_query_days = float(tracks(c, "qline0_nn")[0][:, 0].min())
    pack.write(
        OUT / "guidance.bin",
        {"mu": MU_EM, "tu_days": TU_DAYS, "first_query_days": first_query_days, "replans": len(queries) - 1},
    )


if __name__ == "__main__":
    reverse_diffusion()
    homotopy()
    guidance()
