import { createRouter, createWebHashHistory } from 'vue-router';
import AdventureView from '@/views/AdventureView.vue';
import AccessibleAdventureView from '@/views/AccessibleAdventureView.vue';
import AccessibleCharacterCreationView from '@/views/AccessibleCharacterCreationView.vue';
import AccessibleHomeView from '@/views/AccessibleHomeView.vue';
import CharacterCreationView from '@/views/CharacterCreationView.vue';
import CharacterSheetView from '@/views/CharacterSheetView.vue';
import HomeView from '@/views/HomeView.vue';
import StoryCreatorView from '@/views/StoryCreatorView.vue';
import LayoutConceptView from '@/views/LayoutConceptView.vue';

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/concept/:variant?', name: 'layout-concept', component: LayoutConceptView },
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
      path: '/accessible',
      name: 'accessible-home',
      component: AccessibleHomeView,
    },
    {
      path: '/accessible/create',
      name: 'accessible-create-character',
      component: AccessibleCharacterCreationView,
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
