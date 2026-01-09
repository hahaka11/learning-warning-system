<template>
  <div class="header">
    <!-- 系统标题 -->
    <div class="logo">
      学业预警可视化系统
    </div>

    <!-- 顶部导航 -->
    <el-menu
      mode="horizontal"
      router
      :default-active="activePath"
      background-color="#0F3554"
      text-color="#C9D6DF"
      active-text-color="#FFFFFF"
      class="menu"
    >
      <el-menu-item index="/home">首页</el-menu-item>
      <el-menu-item index="/dashboard">数据概览</el-menu-item>
      <el-menu-item index="/students">学生列表</el-menu-item>
      <el-menu-item index="/risk-behavior-analysis">行为异常分析</el-menu-item>
    </el-menu>
  </div>
</template>

<script setup>
import { useRoute } from 'vue-router'
import { computed } from 'vue'

const route = useRoute()
const activePath = computed(() => route.path)
</script>

<style scoped>
.header {
  display: flex;
  align-items: center;
  height: 56px;
  background-color: #0f3554;
  padding: 0 24px;
}

.logo {
  color: #ffffff;
  font-size: 18px;
  font-weight: bold;
  margin-right: 40px;
  white-space: nowrap;
}

.menu {
  flex: 1;                 /* ✅ 让菜单占满剩余宽度 */
  border-bottom: none;
  background-color: transparent;
  min-width: 0;            /* ✅ 防止 flex 溢出折叠 */
}

</style>
