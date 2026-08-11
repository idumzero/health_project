\# 🏋️‍♂️ FitGuard (핏가드)

> \*\*MediaPipe 비전 AI 기반 현장 피트니스 안전 및 체형 분석 솔루션\*\*



!\[FitGuard Banner](https://via.placeholder.com/1200x400?text=FitGuard+AI+Fitness+Safety+Solution)



<p align="center">

&#x20; <img src="https://img.shields.io/badge/Platform-Android%20%7C%20iOS-brightgreen" />

&#x20; <img src="https://img.shields.io/badge/AI Engine-MediaPipe-orange" />

&#x20; <img src="https://img.shields.io/badge/Tech-Vision%20AI-blue" />

&#x20; <img src="https://img.shields.io/badge/License-MIT-green" />

</p>



\---



\## 📌 Project Overview (프로젝트 개요)

\*\*FitGuard\*\*는 고중량 웨이트 트레이닝(벤치프레스 등) 중 발생하는 \*\*깔림 사고를 방지하는 실시간 비상 감지(Interlock) 시스템\*\* 및 \*\*개인 맞춤형 체형 분석 솔루션\*\*입니다.



스마트폰 카메라만을 활용하여 \*\*MediaPipe 기반 3D 관절 뼈대(Skeleton) 오버레이\*\*를 실시간으로 추적하고, 인바디 데이터와 결합해 사용자 고유의 안전 가동범위를 정의합니다.



\- \*\*개발 기간:\*\* 2026.07 \~ 2026.08

\- \*\*주요 타깃:\*\* 혼자 운동하는 헬스 이용자 (B2C), 무인/상주 헬스장 관제 시스템 (B2B)



\---



\## 🔥 Key Features (주요 기능)



\### 1. 🚨 AI 깔림 감지 \& SOS 비상 Interlock System

\- \*\*20초 정지 감지:\*\* 벤치프레스 진행 중 바벨/관절 위치가 하단 위험 구간에서 20초 이상 정지할 경우 이상 상황으로 판단

\- \*\*시각/청각 경고:\*\* 앱 화면 붉은색 점멸 및 비상 사이렌 출력

\- \*\*B2B 관제 연출:\*\* 헬스장 카운터 및 관제 시스템으로 SOS 비상 신호 송출



\### 2. 🦴 MediaPipe 관절 뼈대 실시간 오버레이

\- On-Device Vision AI를 활용해 별도의 센서 없이 실시간 관절 가동범위(ROM) 및 포즈 추적

\- 사용자 신체 체형 데이터 연동을 통한 위험 각도 모니터링



\### 3. 📊 체형 분석 리포트

\- 운동 후 거북목, 불균형 자세 등 신체 균형도 리포트 자동 생성



\---



\## 🛠 Tech Stack (기술 스택)



| 분류 | 기술 스택 |

| :--- | :--- |

| \*\*Mobile App\*\* | \[ e.g. React Native / Flutter / Android Studio (Kotlin) ] |

| \*\*AI / Computer Vision\*\* | MediaPipe, OpenCV |

| \*\*Backend / DB\*\* | \[ e.g. Node.js / Python FastAPI / Firebase / Oracle SQL / PostgreSQL ] |

| \*\*DevOps / Tools\*\* | Git, GitHub, Vrew (홍보/데모 영상 제작) |



\---



\## 📱 Service Architecture (시스템 구조)

```text

\[ 스마트폰 카메라 ] ──> \[ MediaPipe Vision AI ] ──> \[ 관절 추적 \& 20초 정지 판단 ]

&#x20;                                                             │

&#x20;                                           ┌─────────────────┴─────────────────┐

&#x20;                                           ▼                                   ▼

&#x20;                                \[ 🚨 비상 사이렌 \& SOS ]             \[ 📊 체형 분석 리포트 ]

