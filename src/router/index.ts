import { createRouter, createWebHashHistory } from 'vue-router';
import AdventureView from '@/views/AdventureView.vue';
import AccessibleAdventureView from '@/views/AccessibleAdventureView.vue';
import CharacterCreationView from '@/views/CharacterCreationView.vue';
import CharacterSheetView from '@/views/CharacterSheetView.vue';
import HomeView from '@/views/HomeView.vue';
import StoryCreatorView from '@/views/StoryCreatorView.vue';

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/create',
      name: 'create-character',
      component: CharacterCreationView,
    },
    {
      path: '/adventure',
      name: 'adventure',
      component: AdventureView,
    },
    {
      path: '/accessible/adventure',
      name: 'accessible-adventure',
      component: AccessibleAdventureView,
    },
    {
      path: '/character',
      name: 'character-sheet',
      component: CharacterSheetView,
    },
    {
      path: '/creator',
      name: 'story-creator',
      component: StoryCreatorView,
    },
  ],
  scrollBehavior() {
    return { top: 0 };
  },
});

export default router;
