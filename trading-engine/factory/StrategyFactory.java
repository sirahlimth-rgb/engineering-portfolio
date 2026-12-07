package factory;

import strategy.MovingAverageStrategy;
import strategy.MomentumStrategy;
import strategy.RSIStrategy;
import strategy.TradingStrategy;

public class StrategyFactory {

    public static TradingStrategy createStrategy(String strategyName) {
        if (strategyName.equalsIgnoreCase("movingAverage")) {
            return new MovingAverageStrategy();
        } else if (strategyName.equalsIgnoreCase("rsi")) {
            return new RSIStrategy();
        } else if (strategyName.equalsIgnoreCase("momentum")) {
            return new MomentumStrategy();
        }

        return null;
    }
}