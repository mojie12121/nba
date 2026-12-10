import { useLayoutEffect } from 'react'

const DESKTOP_QUERY = '(min-width: 981px)'

// 桌面球员页只保留页面这一个滚动容器：右栏内容跟着页面滚动位移，
// 位移走完右栏溢出高度后，粘住的整组才随页面离场。只有一个滚动容器，
// 滚轮、触摸、键盘和滚动条在两端的切换顺序才完全一致。
export default function useProfileStage(stageRef, modalRef, contentRef, ready) {
  useLayoutEffect(() => {
    const stage = stageRef.current
    const modal = modalRef.current
    const content = contentRef.current
    if (!ready || !stage || !modal || !content) return undefined

    const desktop = window.matchMedia(DESKTOP_QUERY)
    let range = 0
    let scrollFrame = 0
    let measureFrame = 0

    const clear = () => {
      range = 0
      stage.style.removeProperty('--stage-range')
      content.style.transform = ''
    }

    const apply = () => {
      scrollFrame = 0
      if (!desktop.matches) return
      const progress = Math.min(Math.max(window.scrollY, 0), range)
      content.style.transform = progress > 0 ? `translate3d(0, ${-progress}px, 0)` : ''
    }

    const scheduleApply = () => {
      if (scrollFrame) return
      scrollFrame = window.requestAnimationFrame(apply)
    }

    const measure = () => {
      measureFrame = 0
      if (!desktop.matches) {
        clear()
        return
      }
      // offsetHeight 是布局高度，不受 translate 影响；右栏超出卡片的部分就是滚动行程。
      const overflow = Math.max(0, Math.round(content.offsetHeight - modal.clientHeight))
      range = overflow
      if (overflow > 0) stage.style.setProperty('--stage-range', `${overflow}px`)
      else stage.style.removeProperty('--stage-range')
      apply()
    }

    const scheduleMeasure = () => {
      if (measureFrame) return
      measureFrame = window.requestAnimationFrame(measure)
    }

    measure()
    window.addEventListener('scroll', scheduleApply, { passive: true })
    window.addEventListener('resize', scheduleMeasure)
    desktop.addEventListener('change', scheduleMeasure)

    const observer = new ResizeObserver(scheduleMeasure)
    observer.observe(modal)
    observer.observe(content)

    return () => {
      window.removeEventListener('scroll', scheduleApply)
      window.removeEventListener('resize', scheduleMeasure)
      desktop.removeEventListener('change', scheduleMeasure)
      observer.disconnect()
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame)
      if (measureFrame) window.cancelAnimationFrame(measureFrame)
      clear()
    }
  }, [contentRef, modalRef, ready, stageRef])
}
