// Batch E validation uses the shipped bits and measures loudness after decode.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const command = promisify(execFile);
const expected = {
  sfx: ("swallow_tiny swallow_small swallow_medium swallow_big swallow_huge size_up frenzy " +
    "soda_burst golden target town_reveal win lose tap star_1 star_2 star_3 honey_release chilli_boost harbour_reveal ridge_reveal " +
    "swallow_small_a swallow_small_b swallow_medium_a swallow_medium_b swallow_big_a swallow_big_b").split(" "),
  music: ["bakery_hills","menu","honey_harbour","chilli_ridge"],
};

function requireValue(test,message) {
  if (!test) throw new Error(message);
}

export async function verifyAudio(audio,validated,errors,base) {
  for (const [group,ids] of Object.entries(expected)) {
    const music = group === "music";
    const channels = music ? 2 : 1;
    const loudnessTarget = music ? -20 : -14;
    const maxBytes = music ? 1000000 : 60000;
    const paths = audio?.[group];
    if (Object.keys(paths || {}).length !== ids.length) {
      errors.push(`${group}: expected ${ids.length} entries in models.json`);
    }
    for (const id of ids) {
      const file = paths?.[id];
      await validated(`${group}/${id}`,file,async data => {
        requireValue(file === `assets/audio/${group}/${id}.ogg`,"unexpected audio path");
        requireValue(data.length < maxBytes && data.toString("ascii",0,4) === "OggS",
          `expected Ogg within ${maxBytes} bytes`);
        const input = fileURLToPath(new URL(file,base));
        const { stdout } = await command(process.env.FFPROBE || "ffprobe",[
          "-v","error","-show_entries","format=format_name,duration:stream=codec_type,codec_name,sample_rate,channels",
          "-of","json",input,
        ]);
        const { format,streams } = JSON.parse(stdout);
        const stream = streams?.[0];
        requireValue(format?.format_name === "ogg" && streams.length === 1 && stream.codec_name === "vorbis" &&
          stream.codec_type === "audio" && Number(stream.sample_rate) === 44100 && stream.channels === channels,
          `expected one 44.1 kHz ${channels === 1 ? "mono" : "stereo"} Vorbis stream`);
        const duration = Number(format.duration);
        requireValue(music ? duration >= 60 && duration <= 90 : duration > 0 && duration < 1.5,
          music ? "loop must run from 60 to 90 seconds" : "effect must be shorter than 1.5 seconds");
        const { stderr } = await command(process.env.FFMPEG || "ffmpeg",[
          "-nostdin","-hide_banner","-nostats","-i",input,
          "-af","loudnorm=print_format=json","-f","null","-",
        ]);
        const output = stderr.match(/\{\s*"input_i"[\s\S]*?\}/);
        requireValue(output,"could not measure loudness and true peak");
        const levels = JSON.parse(output[0]);
        const loudness = Number(levels.input_i);
        const peak = Number(levels.input_tp);
        requireValue(Number.isFinite(loudness) && Math.abs(loudness-loudnessTarget) <= 1,
          `expected ${loudnessTarget} LUFS ±1, measured ${loudness} LUFS`);
        requireValue(Number.isFinite(peak) && peak <= -1,`true peak ${peak} dBTP exceeds -1 dBTP`);
        return `44.1 kHz ${channels === 1 ? "mono" : "stereo"} Vorbis · ${duration.toFixed(3)} s · ${loudness.toFixed(2)} LUFS · ${peak.toFixed(2)} dBTP`;
      });
    }
  }
}
