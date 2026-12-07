package strategy;

import java.util.List;
import model.PriceData;
import model.TradeSignal;

public class MovingAverageStrategy implements TradingStrategy {

    @Override
    public String getStrategyName() {
        return "Moving Average Strategy";
    }

    @Override
    public TradeSignal generateSignal(List<PriceData> priceHistory, int currentIndex) {
        if (currentIndex < 4) {
            return new TradeSignal(TradeSignal.SignalType.HOLD, "Not enough data");
        }

        double sum = 0;
        for (int i = currentIndex - 4; i <= currentIndex; i++) {
            sum += priceHistory.get(i).getClosePrice();
        }

        double movingAverage = sum / 5.0;
        double currentPrice = priceHistory.get(currentIndex).getClosePrice();

        if (currentPrice > movingAverage) {
            return new TradeSignal(TradeSignal.SignalType.BUY, "Price above moving average");
        } else if (currentPrice < movingAverage) {
            return new TradeSignal(TradeSignal.SignalType.SELL, "Price below moving average");
        } else {
            return new TradeSignal(TradeSignal.SignalType.HOLD, "Equal to moving average");
        }
    }
}