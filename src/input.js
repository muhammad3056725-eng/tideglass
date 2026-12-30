export function createInput() {
  const pad = document.querySelector("#joystick-pad");
  const knob = document.querySelector("#joystick-knob");
  const touchControls = document.querySelector("#touch-controls");
  const movement = { x: 0, z: 0 };
  let pointerId = null;
  let radius = 1;
  let controlsEnabled = false;

  function reset() {
    pointerId = null;
    movement.x = 0;
    movement.z = 0;
    knob.style.transform = "translate(0, 0)";
  }

  pad.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    pointerId = event.pointerId;
    radius = pad.getBoundingClientRect().width * 0.34;
    pad.setPointerCapture(pointerId);
    update(event);
  });

  pad.addEventListener("pointermove", (event) => {
    if (event.pointerId === pointerId) update(event);
  });

  pad.addEventListener("pointerup", (event) => {
    if (event.pointerId === pointerId) reset();
  });
  pad.addEventListener("pointercancel", reset);
  window.addEventListener("blur", reset);

  function update(event) {
    const bounds = pad.getBoundingClientRect();
    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height / 2;
    let x = (event.clientX - centerX) / radius;
    let z = (event.clientY - centerY) / radius;
    const length = Math.hypot(x, z);
    if (length > 1) {
      x /= length;
      z /= length;
    }
    movement.x = x;
    movement.z = z;
    knob.style.transform = `translate(${x * radius}px, ${z * radius}px)`;
  }

  return {
    getMovement() {
      return { x: movement.x, z: movement.z };
    },
    setEnabled(enabled) {
      const visible = enabled && window.matchMedia("(pointer: coarse)").matches;
      if (visible === controlsEnabled) return;
      controlsEnabled = visible;
      touchControls.hidden = !visible;
      if (!visible) reset();
    },
  };
}
