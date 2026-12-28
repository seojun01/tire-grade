// 등급 분포 막대와 그 아래 숫자를 1~4등급의 종 수로 바꾼다
export function showCounts(root, counts) {
  const parts = root.querySelectorAll('.dist-part')
  const numbers = root.querySelectorAll('.dist-count')
  counts.forEach((count, i) => {
    parts[i].hidden = !count
    parts[i].style.flexGrow = count
    numbers[i].textContent = count
  })
}
