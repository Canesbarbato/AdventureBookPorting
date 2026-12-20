<script setup lang="ts">
import { ref } from 'vue';
import AppHeader from '@/components/AppHeader.vue';
import DevelopmentPlanSidebar from '@/components/DevelopmentPlanSidebar.vue';

const showDevelopmentPlan = ref(false);
</script>

<template>
  <div class="app-shell">
    <AppHeader @open-plan="showDevelopmentPlan = true" />
    <router-view />
    <DevelopmentPlanSidebar
      :open="showDevelopmentPlan"
      @close="showDevelopmentPlan = false"
    />
  </div>
</template>
