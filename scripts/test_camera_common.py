"""Unit tests for camera_common (runs without a Pi: libcamera is stubbed).

    python3 -I scripts/test_camera_common.py
"""

import argparse
import sys
import types
import unittest
from pathlib import Path

stub = types.ModuleType("libcamera")
stub.Transform = lambda **kw: kw
stub.controls = types.SimpleNamespace(
    AfModeEnum=types.SimpleNamespace(Manual="af-manual", Auto="af-auto", Continuous="af-continuous"),
    AfRangeEnum=types.SimpleNamespace(Normal="normal", Macro="macro", Full="full"),
    AwbModeEnum=types.SimpleNamespace(
        Auto="Auto", Daylight="Daylight", Cloudy="Cloudy", Tungsten="Tungsten", Fluorescent="Fluorescent", Indoor="Indoor"
    ),
    AnalogueGainModeEnum=types.SimpleNamespace(Manual="gain-manual"),
)
sys.modules["libcamera"] = stub
sys.path.insert(0, str(Path(__file__).resolve().parent))

import camera_common as cc  # noqa: E402


class FakeCam:
    camera_properties = {"ScalerCropMaximum": (0, 0, 4000, 2000)}
    camera_controls = {}


def close(a, b):
    return all(abs(x - y) < 1e-9 for x, y in zip(a, b))


class RoiMapping(unittest.TestCase):
    roi = (0.1, 0.2, 0.3, 0.4)

    def test_identity(self):
        self.assertEqual(cc.roi_to_sensor_space(self.roi, 0), self.roi)

    def test_180_is_identity_because_sensor_flips(self):
        self.assertEqual(cc.roi_to_sensor_space(self.roi, 180), self.roi)

    def test_90_and_270_swap_size(self):
        self.assertTrue(close(cc.roi_to_sensor_space(self.roi, 90), (0.2, 0.6, 0.4, 0.3)))
        self.assertTrue(close(cc.roi_to_sensor_space(self.roi, 270), (0.4, 0.1, 0.4, 0.3)))

    def test_90_then_270_roundtrip_of_full_frame(self):
        full = (0.0, 0.0, 1.0, 1.0)
        for r in (0, 90, 180, 270):
            self.assertTrue(close(cc.roi_to_sensor_space(full, r), full))


class ScalerCrop(unittest.TestCase):
    def test_requires_configured_camera(self):
        cam = FakeCam()
        cam.camera_properties = {"ScalerCropMaximum": (0, 0, 0, 0)}
        with self.assertRaises(RuntimeError):
            cc.scaler_crop(cam, (0.0, 0.0, 0.5, 0.5), 0, 1920, 1080)

    def test_none_without_roi(self):
        self.assertIsNone(cc.scaler_crop(FakeCam(), None, 0, 1920, 1080))

    def test_keeps_output_aspect_and_stays_inside(self):
        x, y, w, h = cc.scaler_crop(FakeCam(), (0.0, 0.0, 0.5, 0.5), 0, 1920, 1080)
        self.assertAlmostEqual(w / h, 1920 / 1080, places=2)
        self.assertGreaterEqual(x, 0)
        self.assertGreaterEqual(y, 0)
        self.assertLessEqual(x + w, 4000)
        self.assertLessEqual(y + h, 2000)

    def test_full_frame_is_clamped(self):
        x, y, w, h = cc.scaler_crop(FakeCam(), (0.0, 0.0, 1.0, 1.0), 0, 1920, 1080)
        self.assertLessEqual(w, 4000)
        self.assertLessEqual(h, 2000)


class ParseRoi(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(cc.parse_roi("0.25,0.25,0.5,0.5"), (0.25, 0.25, 0.5, 0.5))
        self.assertIsNone(cc.parse_roi(""))

    def test_invalid(self):
        for bad in ("1,2,3", "a,b,c,d", "0.6,0,0.5,0.5"):
            with self.assertRaises(SystemExit):
                cc.parse_roi(bad)


class ImageControls(unittest.TestCase):
    basic = ("ExposureValue", "Brightness", "Contrast", "Saturation", "Sharpness", "AnalogueGain", "AwbMode")
    focus = ("AfMode", "AfRange", "LensPosition")

    def controls(self, *argv, available=basic + focus):
        parser = argparse.ArgumentParser()
        cc.add_common_arguments(parser)
        cam = FakeCam()
        cam.camera_controls = dict.fromkeys(available)
        args = parser.parse_args(["--output", "x", *argv])
        return cc.capture_controls(cam, args), args

    def test_nothing_set_leaves_camera_defaults(self):
        self.assertEqual(self.controls()[0], {"AfMode": "af-manual", "AfRange": "normal"})

    def test_values_including_zero_and_negative(self):
        ctrl, _ = self.controls("--ev", "-0.5", "--saturation", "0", "--awb", "indoor", "--brightness", "-1")
        self.assertEqual(ctrl["ExposureValue"], -0.5)
        self.assertEqual(ctrl["Saturation"], 0)
        self.assertEqual(ctrl["Brightness"], -1)
        self.assertEqual(ctrl["AwbMode"], "Indoor")

    def test_fixed_focus_overrides_autofocus(self):
        ctrl, args = self.controls("--lens-position", "0", "--autofocus-mode", "auto")
        self.assertEqual((ctrl["AfMode"], ctrl["LensPosition"]), ("af-manual", 0))
        self.assertEqual(args.autofocus_mode, "manual")

    def test_fixed_focus_is_ignored_without_lens_motor(self):
        self.assertEqual(self.controls("--lens-position", "5", available=self.basic)[0], {})

    def test_gain_switches_off_automatic_gain_if_supported(self):
        self.assertNotIn("AnalogueGainMode", self.controls("--gain", "2")[0])
        ctrl, _ = self.controls("--gain", "2", available=self.basic + ("AnalogueGainMode",))
        self.assertEqual((ctrl["AnalogueGain"], ctrl["AnalogueGainMode"]), (2, "gain-manual"))


if __name__ == "__main__":
    unittest.main()
