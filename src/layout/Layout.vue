<template>
  <div class="layout">
    <!-- 顶部导航 -->
    <AppHeader />

    <!-- 页面内容 -->
    <el-main class="main">
      <router-view />
    </el-main>

    <!-- 可选页脚 -->
    <AppFooter />
  </div>
</template>

<script setup>
import AppHeader from '../components/AppHeader.vue'
import AppFooter from '../components/AppFooter.vue'
</script>

<style scoped>
.layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.main {
  flex: 1;
  padding: 20px;
  background-color: #f5f7fa;
}
</style>
