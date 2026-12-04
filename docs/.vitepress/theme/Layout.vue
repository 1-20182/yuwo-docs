<script setup lang="ts">
import DefaultTheme from 'vitepress/theme'
import { useCine } from './cine'
import Mascot from './components/Mascot.vue'
import NotFound from './components/NotFound.vue'

useCine()
</script>

<template>
  <DefaultTheme.Layout>
    <template #home-hero-before>
      <div class="yw-hero-ripple" aria-hidden="true" />
    </template>
    <template #home-hero-image>
      <Mascot />
    </template>
    <template #not-found>
      <NotFound />
    </template>
  </DefaultTheme.Layout>
</template>
