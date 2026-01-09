<template>
  <div class="page">

    <!-- ===================== 顶部 KPI ===================== -->
    <el-row :gutter="20">
      <el-col :span="6">
        <StatCard label="总周记录数" :value="overview.total_weeks" />
      </el-col>
      <el-col :span="6">
        <StatCard label="异常周记录数" :value="overview.anomaly_weeks" />
      </el-col>
      <el-col :span="6">
        <StatCard label="异常周占比" :value="formatRatio(overview.anomaly_week_ratio)" />
      </el-col>
      <el-col :span="6">
        <StatCard label="存在异常学生占比" :value="formatRatio(overview.student_ratio)" />
      </el-col>
    </el-row>

    <!-- ===================== 学生轨迹 ===================== -->
    <el-card shadow="hover" class="card" style="margin-top: 16px;">
      <template #header>
        <div class="card-header">
          <div class="title">学生学习行为轨迹（周粒度）</div>
          <el-input
            v-model="studentId"
            placeholder="输入学生学号"
            clearable
            style="width: 240px"
            @keyup.enter="loadStudent"
          >
            <template #append>
              <el-button type="primary" :loading="studentLoading" @click="loadStudent">
                查询
              </el-button>
            </template>
          </el-input>
        </div>
      </template>

      <div v-if="studentError" class="error">{{ studentError }}</div>

      <div v-if="studentDetail" class="meta">
        <el-tag>学号：{{ studentDetail.student_id }}</el-tag>
        <el-tag type="success" style="margin-left: 8px">
          行为基线：{{ studentDetail.baseline_clicks }}
        </el-tag>
        <el-tag type="danger" style="margin-left: 8px">
          异常周数：{{ anomalyWeeks }}
        </el-tag>
      </div>

      <div ref="trendChart" class="chart"></div>

      <div class="hint">
        异常判定规则：weekly_clicks &lt; baseline × 0.6（规则法，可解释）
      </div>
    </el-card>

    <!-- ===================== Top 风险学生 ===================== -->
    <el-card shadow="hover" class="card" style="margin-top: 16px;">
      <template #header>
        <div class="card-header">
          <div class="title">异常行为 Top 学生</div>
          <div class="actions">
            <el-select v-model="riskFilter" placeholder="风险等级" style="width: 140px">
              <el-option label="全部" value="all" />
              <el-option label="高风险" value="2" />
              <el-option label="中风险" value="1" />
              <el-option label="低风险" value="0" />
            </el-select>
            <el-button @click="loadTopRisk" :loading="topLoading">刷新</el-button>
          </div>
        </div>
      </template>

      <el-table :data="filteredTopRisk" stripe>
        <el-table-column prop="student_id" label="学号" width="140" />
        <el-table-column prop="anomaly_weeks" label="异常周数" />
        <el-table-column prop="warning_level" label="风险等级">
          <template #default="{ row }">
            <el-tag :type="riskTag(row.warning_level)">
              {{ riskText(row.warning_level) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120">
          <template #default="{ row }">
            <el-button size="small" type="primary" @click="quickView(row.student_id)">
              查看轨迹
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, computed, nextTick } from 'vue'
import axios from 'axios'
import * as echarts from 'echarts'
import StatCard from '../components/StatCard.vue'

const API = 'http://127.0.0.1:5000'

/* ===================== 状态 ===================== */
const overview = ref({})
const topRisk = ref([])
const riskFilter = ref('all')

const studentId = ref('')
const studentDetail = ref(null)
const studentLoading = ref(false)
const studentError = ref('')

const topLoading = ref(false)

/* ===================== 图表 ===================== */
const trendChart = ref(null)
let chart = null

/* ===================== 计算属性 ===================== */
const anomalyWeeks = computed(() =>
  studentDetail.value
    ? studentDetail.value.timeline.filter(x => x.is_anomaly).length
    : 0
)

const filteredTopRisk = computed(() => {
  if (riskFilter.value === 'all') return topRisk.value
  return topRisk.value.filter(
    x => String(x.warning_level) === riskFilter.value
  )
})

/* ===================== 工具 ===================== */
const formatRatio = x => `${Math.round(x * 1000) / 10}%`
const riskText = l => (l === 2 ? '高风险' : l === 1 ? '中风险' : '低风险')
const riskTag = l => (l === 2 ? 'danger' : l === 1 ? 'warning' : 'success')

/* ===================== 接口 ===================== */
const loadOverview = async () => {
  const { data } = await axios.get(`${API}/api/behavior/overview`)
  overview.value = data
}

const loadTopRisk = async () => {
  topLoading.value = true
  const [{ data: risk }, { data: warning }] = await Promise.all([
    axios.get(`${API}/api/behavior/top-risk`),
    axios.get(`${API}/api/warning/behavior-risk`)
  ])

  topRisk.value = risk.map(r => ({
    ...r,
    warning_level: warning[r.student_id] ?? 0
  }))
  topLoading.value = false
}

const loadStudent = async () => {
  studentError.value = ''
  studentDetail.value = null
  if (!studentId.value) return

  studentLoading.value = true
  try {
    const { data } = await axios.get(
      `${API}/api/behavior/student/${studentId.value}`
    )
    studentDetail.value = data
    await nextTick()
    renderChart(data)
  } catch {
    studentError.value = '未找到该学生'
  } finally {
    studentLoading.value = false
  }
}

const quickView = async id => {
  studentId.value = id
  await loadStudent()
}

/* ===================== 图表渲染（含异常高亮） ===================== */
const renderChart = data => {
  if (!chart) chart = echarts.init(trendChart.value)

  const weeks = data.timeline.map(x => x.week)
  const clicks = data.timeline.map(x => x.weekly_clicks)

  // 异常区间（连续周）
  const markAreas = []
  let start = null
  data.timeline.forEach((x, i) => {
    if (x.is_anomaly && start === null) start = x.week
    if (!x.is_anomaly && start !== null) {
      markAreas.push([{ xAxis: start }, { xAxis: weeks[i - 1] }])
      start = null
    }
  })
  if (start !== null) {
    markAreas.push([{ xAxis: start }, { xAxis: weeks.at(-1) }])
  }

  chart.setOption({
    title: { text: '学习行为趋势（异常周高亮）', left: 'center' },
    tooltip: { trigger: 'axis' },
    grid: { left: '8%', right: '6%', bottom: 50, top: 60 },
    xAxis: { type: 'category', name: '周', data: weeks },
    yAxis: { type: 'value', name: '点击量' },
    series: [
      {
        type: 'line',
        name: '周点击量',
        smooth: true,
        data: clicks,
        markArea: {
          itemStyle: { color: 'rgba(255,0,0,0.12)' },
          data: markAreas
        }
      },
      {
        type: 'line',
        name: '行为基线',
        symbol: 'none',
        lineStyle: { type: 'dashed' },
        data: clicks.map(() => data.baseline_clicks)
      }
    ]
  })
}

/* ===================== 生命周期 ===================== */
onMounted(async () => {
  await loadOverview()
  await loadTopRisk()
})

onBeforeUnmount(() => {
  chart?.dispose()
})
</script>

<style scoped>
.page { padding: 10px; }
.card { border-radius: 10px; }
.chart { height: 360px; }
.card-header { display: flex; justify-content: space-between; }
.actions { display: flex; gap: 10px; }
.error { color: #f56c6c; }
.hint { font-size: 12px; color: #999; margin-top: 6px; }
</style>
