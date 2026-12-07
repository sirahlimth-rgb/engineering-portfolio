package strategy;

import java.util.List;
import model.PriceData;
import model.TradeSignal;

public class RSIStrategy implements TradingStrategy {

    @Override
    public String getStrategyName() {
        return "RSI Strategy";
    }

    @Override
    public TradeSignal generateSignal(List<PriceData> priceHistory, int currentIndex) {
        if (currentIndex < 5) {
            return new TradeSignal(TradeSignal.SignalType.HOLD, "Not enough data");
        }

        double currentPrice = priceHistory.get(currentIndex).getClosePrice();
        double previousPrice = priceHistory.get(currentIndex - 1).getClosePrice();

        if (currentPrice < previousPrice * 0.98) {
            return new TradeSignal(TradeSignal.SignalType.BUY, "RSI-style buy signal");
        } else if (currentPrice > previousPrice * 1.02) {
            return new TradeSignal(TradeSignal.SignalType.SELL, "RSI-style sell signal");
        } else {
            return new TradeSignal(TradeSignal.SignalType.HOLD, "No signal");
        }
    }
}