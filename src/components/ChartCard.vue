<template>
  <el-card class="chart-card" shadow="hover">
    <div class="title">{{ title }}</div>
    <div class="chart">
      <slot />
    </div>
  </el-card>
</template>

<script setup>
/**
 * 图表容器组件
 * 用于包裹 ECharts 图表
 */
defineProps({
  title: {
    type: String,
    required: true
  }
})
</script>

<style scoped>
.chart-card {
  height: 100%;
}

.title {
  font-weight: bold;
  margin-bottom: 10px;
}

.chart {
  height: 300px;
}
</style>
