// 이름만 말하고 주문해 보기. 재고 비율을 모르므로 모든 상품코드를 같은 확률로 뽑는다
export const pickBox = (boxes, random = Math.random) => boxes[Math.floor(random() * boxes.length)]

export const orderText = ({ code, wet }, best) => ({
  title: `${code} 도착, 빗길 ${wet}등급`,
  text: wet > best
    ? `같은 이름에 ${best}등급도 있습니다. 상품코드까지 말해야 고를 수 있습니다.`
    : '이 이름에서 가장 좋은 등급입니다. 이번에는 운이 좋았습니다. 상품코드를 말하면 운에 맡기지 않아도 됩니다.',
})
