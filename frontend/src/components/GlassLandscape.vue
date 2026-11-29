<template>
  <div class="glass-landscape" aria-hidden="true"><i></i><i></i><i></i></div>
</template>

<style scoped>
.glass-landscape {
  position: absolute; inset: 0; overflow: hidden; pointer-events: none; isolation: isolate;
  background: radial-gradient(ellipse at 26% 20%, #f4f8ff 1%, transparent 56%),
    linear-gradient(118deg, #e1eaff 8%, #cadbf7 40%, #a5b3e3 70%, #c5bbdf);
}
.glass-landscape i {
  position: absolute; display: block; width: 94%; height: 146%; left: 34%; top: 34%;
  border-radius: 55% 48% 0 0; transform: rotate(-22deg);
  border-top: 1px solid #f7f8ff;
  background: linear-gradient(175deg, #d6e3ff 1%, #879bd7 10%, #9ca9e2 27%, #bfd9f1 65%);
  box-shadow: inset 0 3px 8px #f7f9ffb0, 0 -8px 36px #6a82c52e;
}
.glass-landscape i:nth-child(2) {
  width: 86%; height: 115%; left: 47%; top: 49%; transform: rotate(-30deg);
  background: linear-gradient(170deg, #bec8f5 1%, #8494d1 8%, #7782c4 19%, #a1c1e6 48%, #899bdd 80%);
}
.glass-landscape i:nth-child(3) {
  width: 74%; height: 94%; left: 58%; top: 62%; transform: rotate(-32deg);
  background: linear-gradient(174deg, #c2dcf8 2%, #94a5e9 11%, #7378c2 27%, #6476bc 50%, #8b9ed1);
}
</style>
