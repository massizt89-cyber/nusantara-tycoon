// input.js — one job: turn mouse and keyboard into game actions.
// Click a plot to open its menu, drag to orbit the camera, wheel to zoom.
// Keys: 1–6 build on the selected empty plot, Space pause, N end day,
// L ledger, M sound, Esc close panels, R rotate camera.

import * as THREE from 'three';
import { plotIndexAt } from './world.js';

export function createInput(canvas, world, callbacks) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let dragging = false;
  let downX = 0;
  let downY = 0;
  let moved = 0;
  let hoverPlot = -1;

  function pickPlot(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, world.camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(ground, hit)) return -1;
    return plotIndexAt(hit.x, hit.z);
  }

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    downX = e.clientX;
    downY = e.clientY;
    moved = 0;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) {
      // Hover highlight on empty plots.
      const p = pickPlot(e.clientX, e.clientY);
      if (p !== hoverPlot) {
        if (hoverPlot >= 0) world.highlightPlot(hoverPlot, false);
        hoverPlot = p;
        if (hoverPlot >= 0) world.highlightPlot(hoverPlot, true);
      }
      return;
    }
    const dx = e.clientX - downX;
    const dy = e.clientY - downY;
    moved += Math.abs(dx) + Math.abs(dy);
    world.setYaw(dx * 0.005);
    downX = e.clientX;
    downY = e.clientY;
  });

  canvas.addEventListener('pointerup', (e) => {
    dragging = false;
    if (moved < 6) {
      const p = pickPlot(e.clientX, e.clientY);
      if (p >= 0) callbacks.onPlotClick(p);
    }
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    world.setZoom(e.deltaY * 0.02);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '6') callbacks.onBuildKey(Number(k) - 1);
    else if (k === ' ') { e.preventDefault(); callbacks.onTogglePause(); }
    else if (k === 'n') callbacks.onEndDay();
    else if (k === 'l') callbacks.onOpenLedger();
    else if (k === 'm') callbacks.onToggleSound();
    else if (k === 'escape') callbacks.onEscape();
    else if (k === 'r') world.setYaw(0.6);
    else if (k === 'enter') callbacks.onEnter();
  });

  return {
    get hoverPlot() {
      return hoverPlot;
    },
  };
}
