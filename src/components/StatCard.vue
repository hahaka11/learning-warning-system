<template>
  <el-card class="stat-card" shadow="hover">
    <div class="value">{{ value }}</div>
    <div class="label">{{ label }}</div>
  </el-card>
</template>

<script setup>
/**
 * 统计卡片组件
 * 用于展示学生数量、预警人数等统计指标
 */
defineProps({
  value: {
    type: [String, Number],
    required: true
  },
  label: {
    type: String,
    required: true
  }
})
</script>

<style scoped>
.stat-card {
  text-align: center;
}

.value {
  font-size: 28px;
  font-weight: bold;
  color: #409eff;
}

.label {
  margin-top: 8px;
  color: #666;
}
</style>
