<script setup lang="ts">
import { computed } from 'vue';
import sheet from '@/assets/icons/asset-sheet.png';

const props = withDefaults(defineProps<{ name: string; size?: number }>(), { size: 48 });
// Centres of the illustrations in the concept sheet, in source pixels.
const positions: Record<string, [number, number]> = {
  book: [282, 89], backpack: [485, 90], dice: [675, 90], save: [860, 90],
  combat: [1060, 90], character: [1250, 90],
  camouflage: [205, 265], hunting: [490, 265], 'sixth-sense': [755, 265],
  tracking: [1030, 265], healing: [1320, 265], weaponskill: [205, 445],
  mindshield: [490, 445], mindblast: [770, 445], 'animal-kinship': [1035, 445],
  'mind-over-matter': [1325, 445], sword: [163, 635], axe: [330, 635],
  helmet: [510, 635], 'chainmail-waistcoat': [692, 635], 'healing-potion': [875, 635],
  meal: [1035, 635], 'gold-crowns': [1217, 635], 'iron-lantern': [1390, 635],
  hero: [590, 850], enemy: [920, 850],
};
const style = computed(() => {
  const [x, y] = positions[props.name] ?? positions.book!;
  const crop = props.name === 'hero' || props.name === 'enemy' ? 240 : 175;
  return {
    width: `${props.size}px`, height: `${props.size}px`,
    backgroundImage: `url(${sheet})`,
    backgroundSize: `${1536 / crop * 100}% ${1024 / crop * 100}%`,
    backgroundPosition: `${(x - crop / 2) / (1536 - crop) * 100}% ${(y - crop / 2) / (1024 - crop) * 100}%`,
  };
});
</script>

<template><span class="asset-icon" :style="style" aria-hidden="true" /></template>

<style scoped>
.asset-icon { display: inline-block; flex: none; background-repeat: no-repeat; image-rendering: pixelated; border-radius: 4px; }
</style>
