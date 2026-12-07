package app;

import data.MarketDataLoader;
import factory.StrategyFactory;
import model.Portfolio;
import model.PriceData;
import report.PerformanceReport;
import simulator.TradingSimulator;
import strategy.TradingStrategy;

import java.util.List;
import java.util.Scanner;

public class Main {

    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        boolean keepRunning = true;

        while (keepRunning) {
            clearTerminal();

            MarketDataLoader loader = new MarketDataLoader();
            String filePath = "data/example_prices.csv";

            System.out.println("===== STOCK TRADING STRATEGY SIMULATOR =====");

            List<String> stockNames = loader.getStockNames(filePath);

            if (stockNames.isEmpty()) {
                System.out.println("No stock columns found in CSV file.");
                break;
            }

            System.out.print("Enter initial deposit ($): ");
            double initialCash = input.nextDouble();

            Portfolio portfolio = new Portfolio(initialCash);

            System.out.println("\nChoose stock:");
            for (int i = 0; i < stockNames.size(); i++) {
                System.out.println((i + 1) + ". " + stockNames.get(i));
            }

            System.out.print("Enter choice: ");
            int stockChoice = input.nextInt();

            if (stockChoice < 1 || stockChoice > stockNames.size()) {
                System.out.println("Invalid stock choice.");
                keepRunning = askRestartOption(input);
                continue;
            }

            String stockName = stockNames.get(stockChoice - 1);

            System.out.print("Enter quantity of stock: ");
            int quantity = input.nextInt();

            System.out.print("Enter start month (1-12): ");
            int startMonth = input.nextInt();

            System.out.print("Enter end month (1-12): ");
            int endMonth = input.nextInt();

            System.out.println("\nChoose strategy:");
            System.out.println("1. movingAverage");
            System.out.println("2. rsi");
            System.out.println("3. momentum");
            System.out.print("Enter choice: ");
            int strategyChoice = input.nextInt();

            String strategyName;

            switch (strategyChoice) {
                case 1:
                    strategyName = "movingAverage";
                    break;
                case 2:
                    strategyName = "rsi";
                    break;
                case 3:
                    strategyName = "momentum";
                    break;
                default:
                    System.out.println("Invalid strategy choice.");
                    keepRunning = askRestartOption(input);
                    continue;
            }

            TradingStrategy strategy = StrategyFactory.createStrategy(strategyName);

            if (strategy == null) {
                System.out.println("Invalid strategy choice.");
                keepRunning = askRestartOption(input);
                continue;
            }

            List<PriceData> allData = loader.loadData(filePath, stockName);
            List<PriceData> filteredData = loader.filterByMonthRange(allData, startMonth, endMonth);

            if (filteredData.isEmpty()) {
                System.out.println("No data found in selected month range.");
                keepRunning = askRestartOption(input);
                continue;
            }

            int dataYear = loader.getYearFromData(filteredData);

            System.out.println("\nSelected Year: " + dataYear);
            System.out.println("Selected Stock: " + stockName);
            System.out.println("Selected Strategy: " + strategy.getStrategyName());

            TradingSimulator simulator = new TradingSimulator(strategy);
            boolean success = simulator.runSimulation(portfolio, filteredData, quantity);

            if (success) {
                double latestStockPrice = simulator.getLatestStockPrice(filteredData);

                PerformanceReport report = new PerformanceReport();
                report.printReport(
                        stockName,
                        quantity,
                        initialCash,
                        portfolio,
                        latestStockPrice,
                        dataYear
                );
            }

            keepRunning = askRestartOption(input);
        }

        System.out.println("Program ended.");
        input.close();
    }

    private static boolean askRestartOption(Scanner input) {
        while (true) {
            System.out.println("\nChoose next action:");
            System.out.println("1. End simulation");
            System.out.println("2. Start new simulation");
            System.out.print("Enter choice: ");

            int choice = input.nextInt();

            if (choice == 1) {
                return false;
            } else if (choice == 2) {
                return true;
            } else {
                System.out.println("Invalid choice. Please enter 1 or 2.");
            }
        }
    }

    private static void clearTerminal() {
        for (int i = 0; i < 40; i++) {
            System.out.println();
        }
    }
}