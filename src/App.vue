<template>
  <div>
    <router-view></router-view>
  </div>

</template>
<script setup>
import { ref, reactive } from "vue"
import { RouterView } from "vue-router"
defineOptions({
  name:'App'
})
</script>
<style scoped></style>