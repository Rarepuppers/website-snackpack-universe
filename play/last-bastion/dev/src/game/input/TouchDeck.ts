import type { PlayerIntent } from "./PlayerIntent";

// Review-only landscape prototype. Never takes over desktop or gamepad controls.
export class TouchDeck {
  private root = document.createElement("div");
  private move = { x: 0, y: 0 };
  private pressed = new Set<string>();
  constructor() {
    const root = this.root;
    root.className = "touch-deck";
    const stick = document.createElement("div");
    stick.className = "touch-stick";
    const thumb = document.createElement("span");
    stick.append(thumb);
    root.append(stick);
    const drag = (event: PointerEvent) => {
      if (!stick.hasPointerCapture(event.pointerId)) return;
      const r = stick.getBoundingClientRect();
      const x = event.clientX - r.left - r.width / 2,
        y = event.clientY - r.top - r.height / 2;
      const d = Math.max(r.width * 0.32, Math.hypot(x, y));
      this.move = { x: x / d, y: y / d };
      thumb.style.transform = "translate(" + this.move.x * 90 + "%," + this.move.y * 90 + "%)";
    };
    stick.onpointerdown = (e) => {
      stick.setPointerCapture(e.pointerId);
      drag(e);
    };
    stick.onpointermove = drag;
    stick.onlostpointercapture = () => {
      this.move = { x: 0, y: 0 };
      thumb.style.transform = "";
    };
    for (const key of ["Roll", "Ultimate", "Kit", "Use"]) {
      const button = document.createElement("button");
      button.textContent = key;
      button.onpointerdown = (event) => {
        button.setPointerCapture(event.pointerId);
        this.pressed.add(key);
      };
      if (key === "Use") {
        button.onlostpointercapture = () => this.pressed.delete("Hold");
        button.addEventListener("pointerdown", () => this.pressed.add("Hold"));
      }
      root.append(button);
    }
    document.body.append(root);
  }
  read(intent: PlayerIntent, blocked: boolean): PlayerIntent {
    this.root.hidden = blocked;
    if (blocked) {
      this.pressed.clear();
      this.move = { x: 0, y: 0 };
      return intent;
    }
    return {
      ...intent,
      move: this.move,
      fireHeld: true,
      evasiveMovePressed: this.pressed.delete("Roll"),
      ultimatePressed: this.pressed.delete("Ultimate"),
      interactPressed: this.pressed.delete("Use"),
      interactHeld: this.pressed.has("Hold"),
      kitPressed: this.pressed.delete("Kit"),
    };
  }
  destroy() {
    this.root.remove();
  }
}
