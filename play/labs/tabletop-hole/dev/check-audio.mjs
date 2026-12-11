// Measure loudness, true peak and ambient seams from the shipped Oggs.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const command = promisify(execFile);
const wave4Effects = "swallow_tiny_a swallow_tiny_b swallow_huge_a swallow_huge_b bump tick pickup_whisk pickup_syrup layer_reveal toy_wind toy_bonk gold_plate".split(" ");
const expected = {
  sfx: [...("swallow_tiny swallow_small swallow_medium swallow_big swallow_huge size_up frenzy " +
    "soda_burst golden target town_reveal win lose tap star_1 star_2 star_3 honey_release chilli_boost harbour_reveal ridge_reveal " +
    "swallow_small_a swallow_small_b swallow_medium_a swallow_medium_b swallow_big_a swallow_big_b").split(" "), ...wave4Effects,"sleigh_bells"],
  music: ["bakery_hills","menu","honey_harbour","chilli_ridge","christmas"],
  ambient: ["bakery","harbour","ridge","frenzy"],
};

function requireValue(test,message) {
  if (!test) throw new Error(message);
}

async function verifySeam(input,rate,seconds,ffmpeg) {
  const { stdout:samples } = await command(ffmpeg,[
    "-nostdin","-v","error","-i",input,"-f","f32le","pipe:1",
  ],{ encoding:"buffer", maxBuffer:Math.max(8_000_000,Math.ceil(rate*seconds*8)+4096) });
  const stride = 8;
  const last = samples.length-stride;
  requireValue(Math.abs(samples.length/stride - seconds*rate) <= 1,
    "decoded loop sample count differs from its duration");
  const jump = Math.max(...[0,4].map(offset =>
    Math.abs(samples.readFloatLE(offset)-samples.readFloatLE(last+offset))));
  requireValue(Number.isFinite(jump) && jump < .001,
    `loop seam jumps by ${jump.toFixed(6)} of full scale`);
  return jump;
}

export async function verifyAudio(audio,validated,errors,base) {
  let updateBytes = 0;
  let christmasBytes = 0;
  const ffmpeg = process.env.FFMPEG || "ffmpeg";
  for (const [group,ids] of Object.entries(expected)) {
    const ambient = group === "ambient";
    const music = group === "music";
    const channels = group === "sfx" ? 1 : 2;
    const paths = audio?.[group];
    if (Object.keys(paths || {}).length !== ids.length) {
      errors.push(`${group}: expected ${ids.length} entries in models.json`);
    }
    for (const id of ids) {
      const frenzy = ambient && id === "frenzy";
      const loudnessTarget = ambient && !frenzy ? -32 : channels === 2 ? -20 : -14;
      const christmasMusic = music && id === "christmas";
      const sleighBells = group === "sfx" && id === "sleigh_bells";
      const maxBytes = christmasMusic ? 500000 : music ? 1000000 : frenzy ? 120000 : ambient ? 300000 : 60000;
      const file = paths?.[id];
      await validated(`${group}/${id}`,file,async data => {
        if (ambient || group === "sfx" && wave4Effects.includes(id)) updateBytes += data.length;
        if (sleighBells) christmasBytes += data.length;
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
        const rate = Number(stream?.sample_rate);
        requireValue(format?.format_name === "ogg" && streams.length === 1 && stream.codec_name === "vorbis" &&
          stream.codec_type === "audio" && (ambient ? rate > 0 : rate === 44100) && stream.channels === channels,
          `expected one ${ambient ? "" : "44.1 kHz "}${channels === 1 ? "mono" : "stereo"} Vorbis stream`);
        const duration = Number(format.duration);
        if (frenzy) requireValue(Math.abs(duration - 8) < .001,"Frenzy must loop at eight seconds");
        else if (ambient) requireValue(duration >= 20 && duration <= 30,"ambient loop must run 20 to 30 seconds");
        else if (christmasMusic) requireValue(duration >= 45 && duration <= 60,"Christmas music must loop for 45 to 60 seconds");
        else if (sleighBells) requireValue(Math.abs(duration-2) <= .1,"sleigh bells must run for about two seconds");
        else if (music) requireValue(duration >= 60 && duration <= 90,"music loop must run 60 to 90 seconds");
        else requireValue(duration > 0 && duration < 1.5,"effect must be shorter than 1.5 seconds");
        const { stderr } = await command(ffmpeg,[
          "-nostdin","-hide_banner","-nostats","-i",input,
          "-af","loudnorm=print_format=json","-f","null","-",
        ]);
        const output = stderr.match(/\{\s*"input_i"[\s\S]*?\}/);
        requireValue(output,"could not measure loudness and true peak");
        const { input_i,input_tp } = JSON.parse(output[0]);
        const loudness = Number(input_i);
        const peak = Number(input_tp);
        requireValue(Number.isFinite(loudness) && Math.abs(loudness-loudnessTarget) <= 1,
          `expected ${loudnessTarget} LUFS ±1, measured ${loudness} LUFS`);
        requireValue(Number.isFinite(peak) && peak <= -1,`true peak ${peak} dBTP exceeds -1 dBTP`);
        const seam = ambient || christmasMusic ? ` · seam ${(await verifySeam(input,rate,duration,ffmpeg)).toFixed(6)}` : "";
        return `${rate/1000} kHz ${channels === 1 ? "mono" : "stereo"} Vorbis · ${duration.toFixed(3)} s · ${loudness.toFixed(2)} LUFS · ${peak.toFixed(2)} dBTP${seam}`;
      });
    }
  }
  return { updateBytes,christmasBytes };
}
