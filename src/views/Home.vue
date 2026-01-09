<template>
  <div class="home">

    <!-- ===================== 系统简介 ===================== -->
    <el-card class="intro-card" shadow="never">
      <h1>学业预警可视化系统</h1>
      <p class="intro-text">
        本系统基于学生在线学习行为数据，构建学业风险识别模型，
        对学生学习投入、学习持续性及行为变化趋势进行分析与可视化展示，
        为教学管理与学业干预提供决策支持。
      </p>
    </el-card>

    <!-- ===================== 核心指标 ===================== -->
    <el-row :gutter="20" style="margin-top: 20px">
      <el-col :span="6">
        <StatCard label="学生总数" :value="summary.total_students" />
      </el-col>
      <el-col :span="6">
        <StatCard label="高风险学生" :value="summary.high_risk" />
      </el-col>
      <el-col :span="6">
        <StatCard label="中风险学生" :value="summary.mid_risk" />
      </el-col>
      <el-col :span="6">
        <StatCard label="低风险学生" :value="summary.low_risk" />
      </el-col>
    </el-row>

    <!-- ===================== 风险提示 ===================== -->
    <el-alert
      v-if="summary.high_risk > 0"
      type="warning"
      show-icon
      class="alert"
      :closable="false"
    >
      当前共有 <b>{{ summary.high_risk }}</b> 名高风险学生，
      建议重点关注学习投入不足、活跃度持续下降的学生群体。
      <el-link
        type="warning"
        style="margin-left: 8px"
        @click="go('/students')"
      >
        查看高风险学生 →
      </el-link>
    </el-alert>

    <!-- ===================== 快捷入口 ===================== -->
    <el-card shadow="hover" class="entry-card">
      <el-space size="large">
        <el-button type="primary" size="large" @click="go('/dashboard')">
          数据概览
        </el-button>
        <el-button type="success" size="large" @click="go('/students')">
          学生列表
        </el-button>
        <el-button type="warning" size="large" @click="go('/risk-behavior-analysis')">
          行为异常分析
        </el-button>
      </el-space>
    </el-card>

  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'
import StatCard from '../components/StatCard.vue'

const router = useRouter()

const summary = ref({
  total_students: 0,
  high_risk: 0,
  mid_risk: 0,
  low_risk: 0
})


// --------------接口请求------------------

// 计算中 / 低风险人数
const loadRiskDistribution = async () => {
  const { data } = await axios.get(
    'http://127.0.0.1:5000/api/viz/warning-distribution'
  )

  data.forEach(item => {
    if (item.level === 0) summary.value.low_risk = item.count
    if (item.level === 1) summary.value.mid_risk = item.count
    if (item.level === 2) summary.value.high_risk = item.count
  })
}


const loadSummary = async () => {
   const { data } = await axios.get(
    'http://127.0.0.1:5000/api/viz/overview'
  )

  summary.value.total_students = data.total_students
}

const go = (path) => {
  router.push(path)
}

onMounted(async () => {
  await loadSummary()
  await loadRiskDistribution()
})
</script>

<style scoped>
.home {
  max-width: 1200px;
  margin: 0 auto;
}

.intro-card h1 {
  margin-bottom: 10px;
}

.intro-text {
  color: #606266;
  line-height: 1.6;
}

.alert {
  margin: 20px 0;
}

.entry-card {
  margin-top: 20px;
  text-align: center;
}
</style>
