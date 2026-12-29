"""Reproduce the 1,024 brush scores for eye 1d37f1c8b6d8 using the study weights.

Requires PyTorch >=2.6, matching torchvision, NumPy >=2, and Pillow.
From the portfolio root:
    python scripts/score_brush_patterns.py --checkpoints ./checkpoints --output scores.json

Output is an array of mean probabilities for the three raw-training seeds.
At index k, zone z (1–10) has speckles when bit (z - 1) of k is set.
Index 0 is the original photograph and 1023 fills every border zone.
"""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
import torch
from numpy._core.multiarray import scalar
from PIL import Image
from torchvision.models import efficientnet_b0


CHECKSUMS = {
    13: "09d80941356a1fbf9d70253f1b80ee5a6efe1738ad133b530f135d276383f2fb",
    42: "80ad7ef01a29a0549821de0bf628f18c1a82eb0f56009df64054226463f1e90b",
    77: "fc88bb8144a81380044c496edaf66435abd7088689c40023cd9f2524b0b63e90",
}
ASSETS = Path(__file__).resolve().parents[1] / "assets" / "research"


def load_model(folder, seed):
    path = folder / f"efficientnet_b0__raw__seed{seed}.pt"
    if hashlib.sha256(path.read_bytes()).hexdigest() != CHECKSUMS[seed]:
        raise ValueError(f"Unexpected SHA-256 for {path.name}")
    # The official checkpoints include one NumPy float64 validation statistic.
    allowed = [(scalar, "numpy._core.multiarray.scalar"), np.dtype, type(np.dtype("float64"))]
    with torch.serialization.safe_globals(allowed):
        saved = torch.load(path, map_location="cpu", weights_only=True)
    if (saved["arch"], saved["regime"], saved["seed"]) != ("efficientnet_b0", "raw", seed):
        raise ValueError(f"Incorrect model metadata in {path.name}")
    model = efficientnet_b0(weights=None)
    model.classifier[1] = torch.nn.Linear(model.classifier[1].in_features, 1)
    model.load_state_dict(saved["state_dict"], strict=True)
    return model.eval()


def load_images():
    arrays = []
    for kind in ("base", "noise", "zones"):
        with Image.open(ASSETS / f"brush-{kind}.png") as photo:
            if photo.mode != "RGB" or photo.size != (224, 224):
                raise ValueError(f"Expected a 224-by-224 RGB PNG for {kind}")
            arrays.append(np.array(photo))
    base, noise, zone_rgb = arrays
    zones = zone_rgb[:, :, 0]
    if not np.array_equal(np.unique(zones), np.arange(11)):
        raise ValueError("Expected a protected retina (0) and ten border zones (1–10)")
    if not np.array_equal(base[zones == 0], noise[zones == 0]):
        raise ValueError("The retinal pixels must match between both inputs")
    bits = np.array([0] + [1 << z for z in range(10)], dtype=np.uint16)[zones]
    return base, noise, bits


@torch.inference_mode()
def score(checkpoints, batch_size):
    base, noise, bits = load_images()
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    models = [load_model(checkpoints, seed) for seed in CHECKSUMS]
    probabilities = []
    for start in range(0, 1024, batch_size):
        indices = np.arange(start, min(1024, start + batch_size), dtype=np.uint16)
        painted = (indices[:, None, None] & bits) != 0
        pixels = np.where(painted[:, :, :, None], noise, base).astype(np.float32)
        normalized = (pixels / 255.0 - mean) / std
        inputs = torch.from_numpy(np.ascontiguousarray(normalized.transpose(0, 3, 1, 2)))
        predictions = [model(inputs).squeeze(1).sigmoid() for model in models]
        averages = torch.stack(predictions).double().mean(dim=0)
        probabilities.extend(averages.tolist())
    if not all(0 <= p <= 1 for p in probabilities):
        raise ValueError("Inference returned an invalid probability")
    return probabilities


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoints", required=True, type=Path, help="Folder with all three study checkpoints")
    parser.add_argument("--output", required=True, type=Path, help="JSON file to write")
    parser.add_argument("--batch-size", default=16, type=int)
    args = parser.parse_args()
    if args.batch_size < 1:
        parser.error("--batch-size must be positive")
    probabilities = score(args.checkpoints, args.batch_size)
    args.output.write_text(json.dumps(probabilities, allow_nan=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
