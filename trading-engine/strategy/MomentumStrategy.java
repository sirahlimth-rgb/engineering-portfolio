package strategy;

import java.util.List;
import model.PriceData;
import model.TradeSignal;

public class MomentumStrategy implements TradingStrategy {

    @Override
    public String getStrategyName() {
        return "Momentum Strategy";
    }

    @Override
    public TradeSignal generateSignal(List<PriceData> priceHistory, int currentIndex) {
        if (currentIndex < 3) {
            return new TradeSignal(TradeSignal.SignalType.HOLD, "Not enough data");
        }

        double currentPrice = priceHistory.get(currentIndex).getClosePrice();
        double oldPrice = priceHistory.get(currentIndex - 3).getClosePrice();

        if (currentPrice > oldPrice) {
            return new TradeSignal(TradeSignal.SignalType.BUY, "Positive momentum");
        } else if (currentPrice < oldPrice) {
            return new TradeSignal(TradeSignal.SignalType.SELL, "Negative momentum");
        } else {
            return new TradeSignal(TradeSignal.SignalType.HOLD, "No momentum");
        }
    }
}