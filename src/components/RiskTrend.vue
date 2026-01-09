<template>
  <div>
    <h2 style="margin-bottom: 20px">📈 学业风险趋势分析</h2>

    <el-card shadow="hover" style="margin-bottom: 20px">
      <div ref="trendChart" style="height: 350px"></div>
    </el-card>

    <el-card shadow="hover">
      <div ref="evolutionChart" style="height: 350px"></div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'
import * as echarts from 'echarts'

const trendChart = ref(null)
const evolutionChart = ref(null)

/* ================= 高风险趋势 ================= */
const loadRiskTrend = async () => {
  const res = await axios.get('http://127.0.0.1:5000/api/viz/risk-trend')
  const { weeks, high_risk_counts } = res.data

  echarts.init(trendChart.value).setOption({
    title: { text: '高风险学生数量变化趋势', left: 'center' },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: weeks },
    yAxis: { type: 'value', name: '学生数量' },
    series: [
      {
        type: 'line',
        data: high_risk_counts,
        smooth: true,
        symbol: 'circle',
        lineStyle: { width: 3 }
      }
    ]
  })
}

/* ================= 风险演化 ================= */
const loadRiskEvolution = async () => {
  const res = await axios.get('http://127.0.0.1:5000/api/viz/risk-evolution')
  const { weeks, low, middle, high } = res.data

  echarts.init(evolutionChart.value).setOption({
    title: { text: '学业风险等级演化分析', left: 'center' },
    tooltip: { trigger: 'axis' },
    legend: { top: 30 },
    xAxis: { type: 'category', data: weeks },
    yAxis: { type: 'value', name: '学生数量' },
    series: [
      { name: '低风险', type: 'bar', stack: 'total', data: low },
      { name: '中风险', type: 'bar', stack: 'total', data: middle },
      { name: '高风险', type: 'bar', stack: 'total', data: high }
    ]
  })
}

onMounted(() => {
  loadRiskTrend()
  loadRiskEvolution()
})
</script>
